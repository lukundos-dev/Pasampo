(function () {
  'use strict';
  let current = null;
  let settled = false;
  let namespace = 'supabase';

  function read(key, fallback) {
    try { return JSON.parse(localStorage.getItem(key)) ?? fallback; }
    catch (_) { return fallback; }
  }
  function write(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); return true; }
    catch (_) { return false; }
  }
  function accountKey(key, uid) { return key + (namespace === 'firebase' ? ':' : ':supabase:') + uid; }
  function profileKey(uid) { return accountKey('pasampo_profile', uid); }
  function notify(previousUid) {
    window.dispatchEvent(new CustomEvent('pasampo-session-change', {
      detail: { previousUid, uid: current?.uid || null }
    }));
  }
  function setSupabaseUser(user, provider = 'supabase') {
    namespace = provider;
    const previousUid = current?.uid || null;
    settled = true;
    try { localStorage.removeItem('pasampo_user'); } catch (_) {}
    if (!user) {
      current = null;
    } else {
      const cached = read(profileKey(user.id), {});
      current = {
        uid: user.id,
        name: String(user.user_metadata?.full_name || user.user_metadata?.name || user.email?.split('@')[0] || 'Pasampo User'),
        email: user.email || '',
        emailVerified: !!user.email_confirmed_at,
        phone: user.phone || user.user_metadata?.contact_phone || cached.phone || '',
        provider: user.app_metadata?.provider || 'email',
        verificationStatus: cached.verificationStatus === 'pending' ? 'pending' : 'not_started',
        verificationSubmittedAt: cached.verificationSubmittedAt || null,
        joinedAt: cached.joinedAt || new Date().toLocaleDateString('en-GB', { month: 'short', year: 'numeric' })
      };
    }
    notify(previousUid);
  }
  window.PasampoSession = {
    get ready() { return settled; },
    getUser() { return current ? { ...current } : null; },
    setSupabaseUser,
    setFirebaseUser(user) {
      setSupabaseUser(user ? {
        id: user.uid, email: user.email,
        email_confirmed_at: user.emailVerified ? true : null,
        phone: user.phoneNumber,
        user_metadata: { full_name: user.displayName },
        app_metadata: { provider: user.providerData?.[0]?.providerId || 'password' }
      } : null, 'firebase');
    },
    saveProfile(profile) {
      if (!current || profile.uid !== current.uid) return false;
      const saved = {
        phone: String(profile.phone || ''),
        verificationStatus: profile.verificationStatus === 'pending' ? 'pending' : 'not_started',
        verificationSubmittedAt: profile.verificationSubmittedAt || null,
        joinedAt: current.joinedAt
      };
      write(profileKey(current.uid), saved);
      current = { ...current, ...saved };
      return true;
    },
    read(key, fallback) {
      return current ? read(accountKey(key, current.uid), fallback) : fallback;
    },
    write(key, value) {
      if (!current) return false;
      return write(accountKey(key, current.uid), value);
    }
  };
})();
