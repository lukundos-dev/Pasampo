const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const root = path.join(__dirname, '..');
const tick = () => new Promise(resolve => setTimeout(resolve, 10));
function setup(overrides = {}) {
  let callback, failure;
  const calls = [];
  const events = [];
  const values = new Map([['pasampo_store:A', JSON.stringify({ name: 'Existing store' })]]);
  const user = { uid: 'A', email: 'buyer@example.test', displayName: 'Test buyer', reload: async () => {}, updateProfile: async function (data) { this.displayName = data.displayName; } };
  const auth = {
    onAuthStateChanged(fn, error) { callback = fn; failure = error; },
    signInWithEmailAndPassword: async () => ({ user }),
    createUserWithEmailAndPassword: async () => ({ user }),
    signInWithPopup: async () => ({ user }),
    sendPasswordResetEmail: async email => calls.push(['reset', email]),
    signOut: async () => { callback(null); },
    ...overrides
  };
  const context = {
    console, clearTimeout, setTimeout: (fn, ms) => ms < 1000 ? setTimeout(fn, ms) : null,
    localStorage: { getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, value), removeItem: key => values.delete(key) },
    CustomEvent: class { constructor(type, init) { this.type = type; this.detail = init.detail; } },
    dispatchEvent: event => events.push(event),
    PasampoSupabaseConfig: { authProvider: 'firebase' },
    firebase: { apps: [], initializeApp: config => calls.push(['initialize', config.projectId]), auth: Object.assign(() => auth, { GoogleAuthProvider: class {} }) }
  };
  context.window = context;
  vm.createContext(context);
  vm.runInContext(fs.readFileSync(path.join(root, 'assets/account-session.js'), 'utf8'), context);
  vm.runInContext(fs.readFileSync(path.join(root, 'assets/firebase-auth.js'), 'utf8'), context);
  context.PasampoAuth.initialize();
  return { context, api: context.PasampoAuth, user, calls, events, emit: value => callback(value), fail: () => failure(new Error('Expired')) };
}
test('release uses the existing Firebase project and preserves owned legacy data', async () => {
  const state = setup();
  state.emit(state.user);
  await tick();
  assert.equal(state.api.provider, 'firebase');
  assert.equal(state.api.googleEnabled, true);
  assert.equal(state.calls[0][1], 'pasampo-e4d7f');
  assert.equal(state.context.PasampoSession.read('pasampo_store', null).name, 'Existing store');
  state.context.PasampoSession.setSupabaseUser({ id: 'A', email: 'a@example.test' });
  assert.equal(state.context.PasampoSession.read('pasampo_store', null), null);
});
test('Firebase sign-up returns the interface expected by the redesigned form', async () => {
  const state = setup();
  const result = await state.api.signUp({ name: 'New seller', phone: '971234567', email: state.user.email, password: 'test-only' });
  assert.equal(result.user.name, 'New seller');
  assert.equal(result.user.phone, '+260971234567');
  assert.equal(result.confirmationRequired, undefined);
});
test('Firebase login, reset, Google and logout retain the live account flow', async () => {
  const state = setup();
  assert.equal((await state.api.signIn({ email: state.user.email, password: 'test-only' })).uid, 'A');
  await state.api.resetPassword(state.user.email);
  assert.equal(state.calls.find(c => c[0] === 'reset')[1], state.user.email);
  await state.api.social('Google', 'seller');
  assert.equal(state.events.find(e => e.type === 'pasampo-auth-return').detail.intent, 'seller');
  await state.api.signOut();
  assert.equal(state.context.PasampoSession.getUser(), null);
});
test('a late Firebase session check cannot undo logout', async () => {
  const state = setup();
  let resolve;
  state.user.reload = () => new Promise(done => { resolve = done; });
  state.emit(state.user);
  state.emit(null);
  resolve();
  await tick();
  assert.equal(state.context.PasampoSession.getUser(), null);
  assert.equal(state.events.some(e => e.type === 'pasampo-auth-error'), false);
});
test('Firebase observer errors revoke the confirmed session', async () => {
  const state = setup();
  state.emit(state.user);
  await tick();
  state.fail();
  assert.equal(state.context.PasampoSession.getUser(), null);
});
test('Supabase migration does not override the selected live Firebase provider', () => {
  const state = setup();
  const live = state.context.PasampoAuth;
  vm.runInContext(fs.readFileSync(path.join(root, 'assets/supabase-auth.js'), 'utf8'), state.context);
  assert.equal(state.context.PasampoAuth, live);
});
