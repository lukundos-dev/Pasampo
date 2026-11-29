const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.join(__dirname, '..');
const source = fs.readFileSync(path.join(root, 'assets/supabase-auth.js'), 'utf8');
const user = { id: 'A', email: 'a@example.test', user_metadata: { full_name: 'A' } };
const session = { access_token: 'test-token', user };
const tick = () => new Promise(resolve => setTimeout(resolve, 10));
function setup(overrides = {}) {
  let callback;
  let current = null;
  let ready = false;
  const events = [];
  const calls = [];
  const auth = {
    onAuthStateChange(fn) { callback = fn; },
    getUser: async token => { calls.push(['getUser', token]); return { data: { user } }; },
    signUp: async options => { calls.push(['signUp', options]); return { data: { user, session: null } }; },
    signInWithPassword: async () => ({ data: { session } }),
    resetPasswordForEmail: async (...args) => { calls.push(['reset', ...args]); return {}; },
    updateUser: async options => { calls.push(['update', options]); return {}; },
    signOut: async options => { calls.push(['signOut', options]); return {}; },
    signInWithOAuth: async options => { calls.push(['oauth', options]); return {}; },
    ...overrides
  };
  const context = {
    URL, URLSearchParams, clearTimeout, setTimeout: (fn, ms) => ms < 1000 ? setTimeout(fn, ms) : null,
    location: { href: 'http://localhost:8765/pasampo.html', pathname: '/pasampo.html', protocol: 'http:' },
    history: { replaceState() {} },
    PasampoSupabaseConfig: { url: 'https://example.supabase.co', publishableKey: 'sb_publishable_test', googleEnabled: true },
    supabase: { createClient(url, key, options) { calls.push(['client', options]); return { auth }; } },
    PasampoSession: {
      get ready() { return ready; },
      getUser: () => current,
      setSupabaseUser(value) { ready = true; current = value ? { uid: value.id } : null; }
    },
    CustomEvent: class { constructor(type, init) { this.type = type; this.detail = init.detail; } },
    dispatchEvent(event) { events.push(event); }
  };
  context.window = context;
  vm.createContext(context);
  vm.runInContext(source, context);
  context.PasampoAuth.initialize();
  return { api: context.PasampoAuth, emit: (event, value) => callback(event, value),
    current: () => current, events, calls, context };
}
test('restored sessions require a server-confirmed user', async () => {
  const state = setup();
  state.emit('INITIAL_SESSION', session);
  assert.equal(state.current(), null);
  await tick();
  assert.equal(state.current().uid, 'A');
  assert.equal(state.calls.find(c => c[0] === 'getUser')[1], 'test-token');
});
test('invalid restored session clears access', async () => {
  const state = setup({ getUser: async () => ({ error: new Error('Expired') }) });
  state.emit('INITIAL_SESSION', session);
  await tick();
  assert.equal(state.current(), null);
  assert.ok(state.events.some(e => e.type === 'pasampo-auth-error'));
});
test('a delayed user check cannot restore access after sign-out', async () => {
  let resolve;
  const state = setup({ getUser: () => new Promise(done => { resolve = done; }) });
  state.emit('INITIAL_SESSION', session);
  await tick();
  state.emit('SIGNED_OUT', null);
  resolve({ data: { user } });
  await tick();
  assert.equal(state.current(), null);
});
test('signup requiring email confirmation never signs the user in', async () => {
  const state = setup();
  const result = await state.api.signUp({ name: 'A', phone: '971234567', email: user.email, password: 'test-password', intent: 'seller' });
  assert.equal(result.confirmationRequired, true);
  assert.equal(state.current(), null);
  const options = state.calls.find(c => c[0] === 'signUp')[1].options;
  assert.match(options.emailRedirectTo, /intent=seller/);
  assert.equal(options.data.role, undefined);
});
test('OAuth redirects but never claims sign-in before the callback', async () => {
  const state = setup();
  await state.api.social('Google', 'seller');
  assert.equal(state.current(), null);
  assert.equal(state.calls.find(c => c[0] === 'oauth')[1].provider, 'google');
});
test('unconfigured Google sign-in cannot start an OAuth flow', async () => {
  const state = setup();
  state.context.PasampoSupabaseConfig.googleEnabled = false;
  await assert.rejects(state.api.social('Google'), /being set up/);
  assert.equal(state.calls.some(c => c[0] === 'oauth'), false);
});
test('password recovery keeps dashboards closed and ends by revoking sessions', async () => {
  const state = setup();
  await assert.rejects(state.api.updatePassword('new-password'), /reset link/);
  state.emit('PASSWORD_RECOVERY', session);
  await tick();
  assert.equal(state.current(), null);
  assert.equal(state.api.recovering, true);
  assert.ok(state.events.some(e => e.type === 'pasampo-password-recovery'));
  await state.api.updatePassword('new-password');
  assert.equal(state.api.recovering, false);
  assert.equal(state.calls.find(c => c[0] === 'signOut')[1].scope, 'global');
});
test('reset emails return to the current hosted HTML path', async () => {
  const state = setup();
  await state.api.resetPassword(user.email);
  assert.equal(state.calls.find(c => c[0] === 'reset')[2].redirectTo, 'http://localhost:8765/pasampo.html?auth=recovery');
});
test('password login errors do not create an application session', async () => {
  const state = setup({ signInWithPassword: async () => ({ error: new Error('Invalid login') }) });
  await assert.rejects(state.api.signIn({ email: user.email, password: 'wrong' }), /Invalid login/);
  assert.equal(state.current(), null);
});
