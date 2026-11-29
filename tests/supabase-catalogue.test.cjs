const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.join(__dirname, '..');
const source = fs.readFileSync(path.join(root, 'assets/supabase-catalogue.js'), 'utf8');
const configSource = fs.readFileSync(path.join(root, 'assets/supabase-config.js'), 'utf8');
function setup(fetch) {
  const events = [];
  const context = { fetch, AbortController, URLSearchParams, setTimeout, clearTimeout,
    CustomEvent: class { constructor(type, init) { this.type = type; this.detail = init.detail; } },
    dispatchEvent: event => events.push(event) };
  context.window = context;
  vm.createContext(context);
  vm.runInContext(configSource, context);
  vm.runInContext(source, context);
  return { api: context.PasampoCatalogue, config: context.PasampoSupabaseConfig, events };
}
const row = {
  id: 1000000000, price: '125.50', status: 'active', category: 'phones',
  title: 'Test phone', store_id: 'test-store', photos: ['https://example.test/phone.jpg', 'javascript:bad'],
  stores: { published: true, name: 'Test store', contact_phone: '260971234567' },
  identityVerified: true, rating: 5, reviews: 1000
};
test('public reads use only a publishable key and do not invent trust', async () => {
  let request;
  const { api, events } = setup(async (url, options) => {
    request = { url, options };
    return { ok: true, json: async () => [row, { ...row, status: 'draft' }, { ...row, stores: { published: false } }] };
  });
  assert.equal(await api.refresh(), true);
  assert.match(request.options.headers.apikey, /^sb_publishable_/);
  assert.equal(request.options.credentials, 'omit');
  assert.equal(request.options.headers.Authorization, undefined);
  assert.match(request.url, /stores/);
  assert.equal(api.getListings().length, 1);
  const listing = api.getListings()[0];
  assert.equal(listing.price, 125.5);
  assert.equal(listing.identityVerified, false);
  assert.equal(listing.reviews, 0);
  assert.equal(listing.images.length, 1);
  listing.images.push('changed');
  assert.equal(api.getListings()[0].images.length, 1);
  assert.equal(events[0].detail.status, 'ready');
});
test('a failed request preserves existing public ads and reports unavailable', async () => {
  let fail = false;
  const { api } = setup(async () => {
    if (fail) throw new Error('Offline');
    return { ok: true, json: async () => [row] };
  });
  await api.refresh();
  fail = true;
  assert.equal(await api.refresh(), false);
  assert.equal(api.getStatus(), 'unavailable');
  assert.equal(api.getListings().length, 1);
});
test('empty database succeeds without promoting sample ads to real offers', async () => {
  const { api } = setup(async () => ({ ok: true, json: async () => [] }));
  assert.equal(await api.refresh(), true);
  assert.equal(api.getListings().length, 0);
});
test('live Supabase public read works and browser writes/private columns are denied',
  { skip: process.env.PASAMPO_LIVE_SUPABASE !== '1' }, async () => {
    const { api, config } = setup(fetch);
    assert.equal(await api.refresh(), true);
    const headers = { apikey: config.publishableKey, 'Content-Type': 'application/json' };
    const write = await fetch(config.url + '/rest/v1/listings', {
      method: 'POST', headers, body: '{}', signal: AbortSignal.timeout(10000)
    });
    assert.ok([401, 403].includes(write.status), 'Public writes must be denied');
    const privateRead = await fetch(config.url + '/rest/v1/stores?select=owner_id', {
      headers, signal: AbortSignal.timeout(10000)
    });
    assert.ok([401, 403].includes(privateRead.status), 'Owner IDs must not be public');
  });
