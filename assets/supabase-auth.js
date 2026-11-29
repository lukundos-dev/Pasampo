(function (root) {
  'use strict';
  if (root.PasampoSupabaseConfig?.authProvider === 'firebase') return;
  let client = null;
  let revision = 0;
  let recovery = false;
  let initialized = false;
  let checking = null;

  function emit(type, detail) {
    root.dispatchEvent(new CustomEvent(type, { detail }));
  }
  function redirectUrl(kind, intent = 'buyer') {
    const url = new URL(root.location.href);
    url.hash = '';
    url.search = '';
    url.searchParams.set('auth', kind);
    if (kind === 'return') url.searchParams.set('intent', intent === 'seller' ? 'seller' : 'buyer');
    return url.href;
  }
  function clear() { root.PasampoSession.setSupabaseUser(null); }
  async function validate(session, turn, event) {
    let timeout;
    try {
      const { data, error } = await Promise.race([
        client.auth.getUser(session.access_token),
        new Promise((_, reject) => { timeout = setTimeout(() => reject(new Error('Session check timed out')), 10000); })
      ]);
      if (turn !== revision) return false;
      if (error || !data?.user) throw error || new Error('Session expired');
      if (event === 'PASSWORD_RECOVERY') recovery = true;
      // Recovery sessions cannot open private dashboards before the password is changed.
      if (recovery) {
        clear();
        emit('pasampo-password-recovery', {});
      } else {
        root.PasampoSession.setSupabaseUser(data.user);
        if (new URL(root.location.href).searchParams.get('auth') === 'return') {
          const intent = new URL(root.location.href).searchParams.get('intent');
          root.history.replaceState({}, '', root.location.pathname);
          emit('pasampo-auth-return', { intent: intent === 'seller' ? 'seller' : 'buyer' });
        }
      }
      return true;
    } catch (_) {
      if (turn === revision) {
        clear();
        emit('pasampo-auth-error', { message: 'We could not confirm your sign-in. Please sign in again.' });
      }
      return false;
    } finally {
      clearTimeout(timeout);
    }
  }
  function requireClient() {
    if (!client) throw new Error('Sign-in could not load. Refresh the page and try again.');
    if (!['https:', 'http:'].includes(root.location.protocol)) throw new Error('Open Pasampo through localhost or its hosted address to sign in.');
    return client;
  }
  async function accept(session) {
    const turn = ++revision;
    if (!session || !await validate(session, turn, 'SIGNED_IN')) throw new Error('We could not confirm your sign-in. Please try again.');
    return root.PasampoSession.getUser();
  }
  root.PasampoAuth = {
    provider: 'supabase',
    get googleEnabled() { return !!root.PasampoSupabaseConfig.googleEnabled; },
    get ready() { return !!client; },
    get recovering() { return recovery; },
    initialize() {
      if (initialized) return;
      initialized = true;
      try {
        const config = root.PasampoSupabaseConfig;
        client = root.supabase.createClient(config.url, config.publishableKey, {
          auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: 'pkce',
            storageKey: 'pasampo-supabase-auth' }
        });
        client.auth.onAuthStateChange((event, session) => {
          const turn = ++revision;
          if (event === 'SIGNED_OUT' || !session) {
            recovery = false;
            clear();
            return;
          }
          if (root.PasampoSession.getUser()?.uid !== session.user.id || event === 'PASSWORD_RECOVERY') clear();
          // Supabase callbacks run under its auth lock. Validate outside that callback.
          setTimeout(() => { if (turn === revision) validate(session, turn, event); }, 0);
        });
        const url = new URL(root.location.href);
        const fragment = new URLSearchParams(url.hash.slice(1));
        if (url.searchParams.has('error') || fragment.has('error')) {
          root.history.replaceState({}, '', root.location.pathname);
          emit('pasampo-auth-error', { message: 'That sign-in link could not be used. It may have expired. Please try again or request a new reset link.' });
        }
        checking = setTimeout(() => {
          if (!root.PasampoSession.ready) { ++revision; clear(); }
        }, 15000);
      } catch (_) {
        client = null;
        clear();
        emit('pasampo-auth-error', { message: 'Sign-in could not load. Refresh the page and try again.' });
      }
    },
    async signUp({ name, phone, email, password, intent }) {
      const { data, error } = await requireClient().auth.signUp({
        email, password, options: { emailRedirectTo: redirectUrl('return', intent),
          data: { full_name: name, contact_phone: '+260' + phone } }
      });
      if (error) throw error;
      if (!data.session) return { confirmationRequired: true };
      return { user: await accept(data.session) };
    },
    async signIn({ email, password }) {
      recovery = false;
      const { data, error } = await requireClient().auth.signInWithPassword({ email, password });
      if (error) throw error;
      return accept(data.session);
    },
    async resetPassword(email) {
      const { error } = await requireClient().auth.resetPasswordForEmail(email, { redirectTo: redirectUrl('recovery') });
      if (error) throw error;
    },
    async updatePassword(password) {
      if (!recovery) throw new Error('Open the password reset link in your email first.');
      const { error } = await requireClient().auth.updateUser({ password });
      if (error) throw error;
      const result = await client.auth.signOut({ scope: 'global' });
      if (result.error) throw result.error;
      recovery = false;
      ++revision;
      clear();
      root.history.replaceState({}, '', root.location.pathname);
    },
    async social(provider, intent) {
      if (provider !== 'Google') throw new Error('Unsupported sign-in provider.');
      if (!root.PasampoSupabaseConfig.googleEnabled) throw new Error('Google sign-in is being set up. Please use email for now.');
      const { error } = await requireClient().auth.signInWithOAuth({
        provider: 'google', options: { redirectTo: redirectUrl('return', intent) }
      });
      if (error) throw error;
    },
    async signOut() {
      const { error } = await requireClient().auth.signOut({ scope: 'local' });
      if (error) throw error;
      ++revision;
      clearTimeout(checking);
      recovery = false;
      clear();
    }
  };
})(window);
