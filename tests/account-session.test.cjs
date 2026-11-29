const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const root = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'pasampo.html'), 'utf8');
const source = fs.readFileSync(path.join(root, 'assets/account-session.js'), 'utf8');
const user = uid => ({ id: uid, email: uid + '@example.test', user_metadata: { full_name: uid }, app_metadata: { provider: 'email' } });

function setup(seed = {}) {
  const data = new Map(Object.entries(seed));
  const events = [];
  const listeners = {};
  const elements = new Map();
  const element = id => {
    if (!elements.has(id)) elements.set(id, {
      innerHTML: '', textContent: '', value: '', style: {}, dataset: {},
      classList: { add() {}, remove() {}, toggle() {}, contains() { return false; } },
      addEventListener() {}, querySelectorAll() { return []; },
      attributes: {}, setAttribute(name, value) { this.attributes[name] = value; },
      showModal() { this.open = true; }, close() { this.open = false; }
    });
    return elements.get(id);
  };
  const context = {
    localStorage: {
      getItem: key => data.get(key) ?? null,
      setItem: (key, value) => data.set(key, value),
      removeItem: key => data.delete(key)
    },
    document: {
      documentElement: { dataset: {} }, body: { style: {} },
      getElementById: element, querySelectorAll: () => [], querySelector: () => null,
      addEventListener() {}
    },
    CustomEvent: class { constructor(type, init) { this.type = type; this.detail = init.detail; } },
    setTimeout: () => 0, requestAnimationFrame: () => 0,
    MutationObserver: class { observe() {} },
    IntersectionObserver: class { observe() {} }, console
  };
  context.window = context;
  context.scrollTo = () => {};
  context.addEventListener = (type, callback) => (listeners[type] ||= []).push(callback);
  context.dispatchEvent = event => {
    events.push(event);
    (listeners[event.type] || []).forEach(callback => callback(event));
  };
  vm.createContext(context);
  vm.runInContext(source, context);
  vm.runInContext(fs.readFileSync(path.join(root, 'assets/marketplace-dashboards.js'), 'utf8'), context);
  vm.runInContext(fs.readFileSync(path.join(root, 'assets/classifieds.js'), 'utf8'), context);
  vm.runInContext(fs.readFileSync(path.join(root, 'assets/listing-experience.js'), 'utf8'), context);
  vm.runInContext(fs.readFileSync(path.join(root, 'assets/supabase-config.js'), 'utf8'), context);
  vm.runInContext(fs.readFileSync(path.join(root, 'assets/supabase-catalogue.js'), 'utf8'), context);
  return { context, data, events, element, session: context.PasampoSession };
}

function dashboardSetup() {
  const state = setup();
  const scripts = [...html.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g)].map(m => m[1]);
  scripts.filter(s => s.trim()).forEach(s => vm.runInContext(s, state.context));
  return state;
}


test('legacy browser profile cannot authenticate or approve a visitor', () => {
  const { session } = setup({ pasampo_user: JSON.stringify({ uid: 'A', verificationStatus: 'verified' }) });
  assert.equal(session.getUser(), null);
  session.setSupabaseUser(user('A'));
  assert.equal(session.getUser().verificationStatus, 'not_started');
});

test('account switches isolate saved ads, messages, store, listings and reports', () => {
  const { session } = setup();
  session.setSupabaseUser(user('A'));
  const keys = ['pasampo_favourites', 'pasampo_convos', 'pasampo_store', 'pasampo_listings', 'pasampo_reports'];
  keys.forEach(key => session.write(key, ['private-A']));
  session.setSupabaseUser(user('B'));
  keys.forEach(key => assert.equal(session.read(key, null), null));
  assert.equal(session.getUser().name, 'B');
  session.setSupabaseUser(user('A'));
  keys.forEach(key => assert.equal(session.read(key, [])[0], 'private-A'));
  session.setSupabaseUser(null);
  assert.equal(session.getUser(), null);
  assert.equal(session.write('pasampo_store', {}), false);
});

test('refresh waits for Supabase before restoring private data', () => {
  const first = setup();
  first.session.setSupabaseUser(user('A'));
  first.session.write('pasampo_favourites', [1]);
  const next = setup(Object.fromEntries(first.data));
  assert.equal(next.session.ready, false);
  assert.equal(next.session.read('pasampo_favourites', null), null);
  next.session.setSupabaseUser(user('A'));
  assert.equal(next.session.read('pasampo_favourites', [])[0], 1);
});

test('save-ad sign-in resumes without making the buyer a seller', () => {
  const { context, session, element } = dashboardSetup();
  session.setSupabaseUser(null);
  context.toggleFavourite(1);
  assert.equal(element('auth-context-title').textContent, 'Buyer account');
  context.showToast = () => {};
  session.setSupabaseUser(user('buyer'));
  context.completePendingAuthAction();
  assert.equal(context.savedAds()[0], 1);
  assert.equal(context.getStoreSettings().isSeller, false);
  assert.match(element('buyer-content').innerHTML, /Samsung Galaxy A54/);
  session.setSupabaseUser(user('B'));
  context.navigate('buyer');
  assert.match(element('buyer-content').innerHTML, /Nothing saved yet/);
});

test('browsing and seller contact links do not require an account', () => {
  const { context, session, element } = dashboardSetup();
  session.setSupabaseUser(null);
  context.navigate('browse');
  assert.equal(vm.runInContext('currentPage', context), 'browse');
  const buttons = context.contactButtons({ id: 99, title: 'Phone', sellerId: 'other', contactPhone: '+260971234567' });
  assert.match(buttons, /href="tel:\+260971234567"/);
  assert.match(buttons, /https:\/\/wa.me\/260971234567/);
  assert.doesNotMatch(element('browse-grid').innerHTML, /Buy Now|Checkout|Add to Cart/);
});

test('seller signs in to store setup and can save contact details and colour', () => {
  const { context, session, element } = dashboardSetup();
  session.setSupabaseUser(null);
  context.navigate('store');
  assert.equal(element('auth-context-title').textContent, 'Seller account');
  session.setSupabaseUser(user('seller'));
  context.completePendingAuthAction();
  element('ds-name').value = 'Lusaka Phones';
  element('ds-phone').value = '0971234567';
  element('ds-colour').value = '#228833';
  element('ds-tagline').value = 'Local phones';
  element('ds-bio').value = 'Phones and accessories';
  context.saveDashboardStore({ preventDefault() {} });
  assert.equal(context.getStoreSettings().created, true);
  assert.equal(context.getStoreSettings().contactPhone, '+260971234567');
  assert.equal(context.getStoreSettings().color, '#228833');
  assert.match(element('store-content').innerHTML, /Add your first item/);
});

test('seller can publish, edit price, mark sold, renew and remove an ad', () => {
  const { context, session, element } = dashboardSetup();
  session.setSupabaseUser(user('seller'));
  context.saveStoreSettings({ name: 'Shop', created: true, isSeller: true, contactPhone: '+260971234567' });
  context.startNewListing();
  const fill = price => {
    element('dl-title').value = 'My phone <new>';
    element('dl-description').value = 'Original charger included';
    element('dl-category').value = 'phones';
    element('dl-condition').value = 'Good';
    element('dl-location').value = 'Chilenje';
    element('s-price').value = price;
  };
  fill('1500');
  vm.runInContext("listingDraft.images = ['data:image/png;base64,cGhvdG8=']", context);
  context.saveDashboardListing({ preventDefault() {} });
  const first = context.getSavedListings()[0];
  assert.equal(first.desc, 'Original charger included');
  assert.equal(first.identityVerified, false);
  assert.equal(first.contactPhone, '+260971234567');
  assert.match(element('store-content').innerHTML, /My phone &lt;new&gt;/);
  context.navigate('sell', first.id);
  fill('1700');
  context.saveDashboardListing({ preventDefault() {} });
  assert.equal(context.getSavedListings()[0].price, 1700);
  assert.equal(context.getSavedListings()[0].images[0], first.images[0]);
  context.setListingStatus(first.id, 'sold');
  assert.equal(context.activeListings().some(p => p.id === first.id), false);
  context.setListingStatus(first.id, 'active');
  assert.equal(context.activeListings().some(p => p.id === first.id), true);
  context.deleteDashboardListing(first.id);
  assert.equal(context.getSavedListings().length, 0);
});

test('active plan limit counts active ads and rejects an over-limit renewal', () => {
  const { context, session } = dashboardSetup();
  session.setSupabaseUser(user('seller'));
  context.showToast = () => {};
  context.saveStoreSettings({ name: 'Shop', created: true, isSeller: true });
  const listings = Array.from({ length: 6 }, (_, i) => ({ id: 100 + i, sellerId: 'seller', title: 'Phone', price: 1, cat: 'phones', cond: 'New', status: i === 5 ? 'sold' : 'active' }));
  context.storageSet('pasampo_listings', listings);
  context.setListingStatus(105, 'active');
  assert.equal(context.getSavedListings().find(p => p.id === 105).status, 'sold');
  context.setListingStatus(100, 'sold');
  context.setListingStatus(105, 'active');
  assert.equal(context.getSavedListings().find(p => p.id === 105).status, 'active');
});

test('search combines category, area and price, excluding sold ads', () => {
  const { context, session, element } = dashboardSetup();
  session.setSupabaseUser(null);
  element('browse-area').value = 'Woodlands';
  element('browse-min').value = '2000';
  element('browse-max').value = '3000';
  vm.runInContext("browseCat='phones'", context);
  context.renderBrowseGrid();
  assert.equal(element('browse-count').textContent, '1 ad found · 1 sample ad');
  assert.match(element('browse-grid').innerHTML, /Samsung Galaxy A54/);
  assert.doesNotMatch(element('browse-grid').innerHTML, /iPhone 13/);
});

test('product view has gallery, seller panel, area and honest sample status', () => {
  const { context, element } = dashboardSetup();
  context.navigate('product', 1);
  const product = element('product-content').innerHTML;
  assert.match(product, /ad-detail-layout/);
  assert.match(product, /Price and seller/);
  assert.match(product, /Lusaka, Woodlands/);
  assert.match(product, /Sample ad with illustrative photos/);
  assert.doesNotMatch(product, /Market price|Verified ID|Negotiable/);
});

test('gallery changes photos, wraps, and updates the expanded viewer', () => {
  const { context, element } = dashboardSetup();
  context.navigate('product', 1);
  context.moveAdPhoto(1);
  assert.equal(element('ad-photo-count').textContent, '2 / 3');
  assert.match(element('ad-main-photo').src, /photo-151170/);
  context.openAdPhoto();
  assert.equal(element('photo-dialog').open, true);
  context.moveAdPhoto(1);
  assert.equal(element('full-ad-photo-count').textContent, '3 / 3');
  context.moveAdPhoto(1);
  assert.equal(element('ad-photo-count').textContent, '1 / 3');
  context.selectAdPhoto(1, -1);
  assert.equal(element('ad-photo-count').textContent, '1 / 3');
});

test('location picker searches Lusaka areas and filters ads without sign-in', () => {
  const { context, element, session } = dashboardSetup();
  session.setSupabaseUser(null);
  context.openLocationPicker();
  assert.equal(element('location-dialog').open, true);
  element('location-search').value = 'wood';
  context.renderLocationAreas();
  assert.match(element('location-results').innerHTML, /Woodlands/);
  assert.doesNotMatch(element('location-results').innerHTML, /Kabulonga/);
  assert.match(element('location-results').innerHTML, /1 sample ad/);
  const index = vm.runInContext("LUSAKA_AREAS.indexOf('Woodlands')", context);
  context.chooseLocation(index);
  assert.equal(element('browse-area').value, 'Woodlands');
  assert.equal(element('location-dialog').open, false);
  assert.equal(vm.runInContext('currentPage', context), 'browse');
  assert.match(element('browse-grid').innerHTML, /Samsung Galaxy A54/);
  assert.doesNotMatch(element('browse-grid').innerHTML, /iPhone 13/);
  context.chooseLocation(-1);
  assert.equal(element('browse-area').value, '');
});

test('area matching supports CBD and unknown choices cannot change filters', () => {
  const { context, element } = dashboardSetup();
  assert.equal(context.areaMatches('Lusaka CBD', 'central business district'), true);
  assert.equal(context.areaMatches('Lusaka, Woodlands', 'Chilenje'), false);
  context.chooseLocation(999);
  assert.equal(element('browse-area').value, '');
  const options = context.locationSelectOptions('Lusaka, Woodlands');
  assert.match(options, /Lusaka, Woodlands" selected/);
  assert.doesNotMatch(options, /Lagos/);
});

test('grid/list switch and clear filters preserve predictable browse state', () => {
  const { context, element } = dashboardSetup();
  context.setBrowseLayout('list');
  assert.equal(element('view-list').attributes['aria-pressed'], 'true');
  context.setBrowseLayout('invalid');
  assert.equal(vm.runInContext('browseLayout', context), 'list');
  element('browse-area').value = 'Woodlands';
  element('browse-min').value = '100';
  context.resetBrowseFilters();
  assert.equal(element('browse-area').value, '');
  assert.equal(element('browse-min').value, '');
  assert.equal(vm.runInContext('browseCat', context), 'all');
});

test('reporting records an account-owned local preview without claiming moderation', () => {
  const { context, session, element } = dashboardSetup();
  session.setSupabaseUser(user('A'));
  context.navigate('report', 1);
  element('report-reason').value = 'Suspected scam';
  element('report-detail').value = 'Unusual request';
  context.submitAdReport({ preventDefault() {} }, 1);
  assert.match(element('report-result').textContent, /Moderation is not connected/);
  assert.equal(context.storageGet('pasampo_reports', [])[0].reporterId, 'A');
  session.setSupabaseUser(user('B'));
  assert.equal(context.storageGet('pasampo_reports', []).length, 0);
});

test('plans do not grant paid features or charge for goods', () => {
  const { context, element } = dashboardSetup();
  context.renderPlans();
  assert.match(element('plans-content').innerHTML, /K500/);
  assert.match(element('plans-content').innerHTML, /K20/);
  assert.match(element('plans-content').innerHTML, /Not available yet/);
  assert.equal(typeof context.activatePremium, 'undefined');
  assert.equal(typeof context.openCheckoutModal, 'undefined');
  assert.equal(typeof context.recordOrder, 'undefined');
});

test('identity approval cannot be supplied by a browser-owned record', () => {
  const { context } = dashboardSetup();
  assert.equal(context.hasTierOneIdentity({ identityVerified: true, verified: true }), false);
  assert.equal(context.hasTierTwoBadge({ identityVerified: true, reviews: 100, rating: 5 }), false);
  context.renderIdentityStatus();
  assert.equal(typeof context.submitKyc, 'undefined');
});

test('session transition clears private screens and message drafts', () => {
  const { context, session, element } = dashboardSetup();
  session.setSupabaseUser(user('A'));
  context.navigate('buyer');
  element('buyer-content').innerHTML = 'private-A';
  element('chat-panel').innerHTML = 'private-A';
  session.setSupabaseUser(user('B'));
  assert.equal(element('buyer-content').innerHTML, '');
  assert.equal(element('chat-panel').innerHTML, '');
  assert.equal(vm.runInContext('currentPage', context), 'home');
});

test('Supabase session loss revokes access', () => {
  const { session } = setup();
  session.setSupabaseUser(user('A'));
  session.setSupabaseUser(null);
  assert.equal(session.getUser(), null);
});

test('signup confirmation screen does not open a private dashboard', async () => {
  const { context, session, element } = dashboardSetup();
  session.setSupabaseUser(null);
  context.PasampoAuth = { ready: true, signUp: async () => ({ confirmationRequired: true }) };
  element('au-name').value = 'Test buyer';
  element('au-phone').value = '971234567';
  element('au-email').value = 'buyer@example.test';
  element('au-pass').value = 'test-password';
  element('au-terms').checked = true;
  await context.doSignUp();
  assert.match(element('auth-body').innerHTML, /Check your email/);
  assert.equal(session.getUser(), null);
  assert.equal(vm.runInContext('currentPage', context), 'home');
  assert.equal(vm.runInContext('authBusy', context), false);
});

test('old Firebase caches are not assigned to a Supabase account', () => {
  const { session } = setup({ 'pasampo_store:A': JSON.stringify({ name: 'Old private store' }) });
  session.setSupabaseUser(user('A'));
  assert.equal(session.read('pasampo_store', null), null);
});

test('public sample ads have no fabricated trust or contact claims', () => {
  const { context } = dashboardSetup();
  const sample = context.getProduct(1);
  assert.equal(sample.isDemo, true);
  assert.equal(sample.rating, 0);
  assert.equal(sample.views, 0);
  assert.equal(sample.identityVerified, false);
  assert.match(context.productCard(sample, ''), /Sample ad/);
  assert.doesNotMatch(context.productCard(sample, ''), /✓ Verified|Buy Now|Checkout/);
});

test('HTML and scripts parse, entry files match, and sale payment code is absent', () => {
  for (const m of html.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g)) new vm.Script(m[1]);
  for (const file of ['assets/account-session.js', 'assets/marketplace-dashboards.js', 'assets/classifieds.js']) new vm.Script(fs.readFileSync(path.join(root, file), 'utf8'));
  assert.equal(fs.readFileSync(path.join(root, 'index.html'), 'utf8'), html);
  assert.doesNotMatch(html, /Generate Demo Sale|12,400|3,200\+|8,900|openCheckoutModal|function getCart|COMMISSION_RATE/);
});

test('design refactor keeps semantic navigation and labelled account fields', () => {
  assert.match(html, /class="site-nav-links" aria-label="Main navigation"/);
  assert.match(html, /aria-controls="mobile-menu"/);
  assert.match(html, /id="main-content"/);
  assert.match(html, /for="au-email"/);
  assert.match(html, /for="si-email"/);
  assert.match(html, /for="reset-email"/);
  assert.match(html, /aria-label="Close account form"/);
  const css = fs.readFileSync(path.join(root, 'assets/design-system.css'), 'utf8');
  assert.match(css, /--color-primary:#dc2626/);
  assert.match(css, /prefers-reduced-motion/);
  assert.doesNotMatch(css, /linear-gradient|radial-gradient|[0-9]vw|letter-spacing:\s*-/);
  for (const asset of ['pasampo-marketplace-hero.jpg', 'pasampo-marketplace-hero-mobile.jpg', 'icons/menu.svg', 'icons/chevron-down.svg']) {
    assert.ok(fs.existsSync(path.join(root, 'assets', asset)), asset);
  }
});
