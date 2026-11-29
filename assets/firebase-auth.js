(function (root) {
  'use strict';
  if (root.PasampoSupabaseConfig?.authProvider !== 'firebase') return;
  let auth = null;
  let revision = 0;
  function clear() { root.PasampoSession.setFirebaseUser(null); }
  async function accept(user) {
    const turn = ++revision;
    if (!user) { clear(); return null; }
    let timeout;
    try {
      await Promise.race([
        user.reload(),
        new Promise((_, reject) => { timeout = setTimeout(() => reject(new Error('Session check timed out')), 15000); })
      ]);
      if (turn !== revision) throw Object.assign(new Error('Sign-in was cancelled. Please try again.'), { code: 'pasampo/stale-session' });
      root.PasampoSession.setFirebaseUser(user);
      return root.PasampoSession.getUser();
    } catch (error) {
      if (turn !== revision) throw Object.assign(new Error('Sign-in was cancelled. Please try again.'), { code: 'pasampo/stale-session' });
      if (turn === revision) clear();
      throw error;
    } finally { clearTimeout(timeout); }
  }
  function requireAuth() {
    if (!auth) throw new Error('Sign-in could not load. Refresh the page and try again.');
    return auth;
  }
  root.PasampoAuth = {
    provider: 'firebase',
    googleEnabled: true,
    get ready() { return !!auth; },
    initialize() {
      if (auth) return;
      try {
        const config = {
          apiKey: 'AIzaSyDZPBnpbWttDAV7xxDfi2mujiEDgIa1RoU',
          authDomain: 'pasampo-e4d7f.firebaseapp.com',
          projectId: 'pasampo-e4d7f',
          storageBucket: 'pasampo-e4d7f.firebasestorage.app',
          messagingSenderId: '708502965513',
          appId: '1:708502965513:web:b15c4d41d43a31e0f357d8'
        };
        if (!root.firebase.apps.length) root.firebase.initializeApp(config);
        auth = root.firebase.auth();
        auth.onAuthStateChanged(user => {
          if (user && root.PasampoSession.getUser()?.uid !== user.uid) clear();
          accept(user).catch(error => {
            if (error.code === 'pasampo/stale-session') return;
            root.dispatchEvent(new CustomEvent('pasampo-auth-error', { detail: { message: 'We could not confirm your sign-in. Please sign in again.' } }));
          });
        }, () => { ++revision; clear(); });
      } catch (_) {
        auth = null;
        clear();
        root.dispatchEvent(new CustomEvent('pasampo-auth-error', { detail: { message: 'Sign-in could not load. Refresh the page and try again.' } }));
      }
    },
    async signUp({ name, phone, email, password }) {
      const result = await requireAuth().createUserWithEmailAndPassword(email, password);
      await result.user.updateProfile({ displayName: name });
      const user = await accept(result.user);
      root.PasampoSession.saveProfile({ ...user, phone: '+260' + phone });
      return { user: root.PasampoSession.getUser() };
    },
    async signIn({ email, password }) {
      return accept((await requireAuth().signInWithEmailAndPassword(email, password)).user);
    },
    async resetPassword(email) { await requireAuth().sendPasswordResetEmail(email); },
    async social(provider, intent) {
      if (provider !== 'Google') throw new Error('Unsupported sign-in provider.');
      await accept((await requireAuth().signInWithPopup(new root.firebase.auth.GoogleAuthProvider())).user);
      root.dispatchEvent(new CustomEvent('pasampo-auth-return', { detail: { intent: intent === 'seller' ? 'seller' : 'buyer' } }));
    },
    async signOut() {
      await requireAuth().signOut();
      ++revision;
      clear();
    }
  };
})(window);
