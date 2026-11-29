function activeListings() { return allProducts().filter(p => (p.status || 'active') === 'active'); }
function savedAds() { return storageGet('pasampo_favourites', []); }
function toggleFavourite(id) {
  if (!getUser()) { requireAuth('buyer', null, { favourite: id }); return; }
  const saved = savedAds();
  const updated = saved.includes(id) ? saved.filter(item => item !== id) : [...saved, id];
  storageSet('pasampo_favourites', updated);
  if (currentPage === 'buyer') renderBuyerDashboard();
  else if (currentPage === 'product') renderProduct();
  else showToast(updated.includes(id) ? 'Ad saved.' : 'Ad removed from saved ads.');
}
function renderBuyerDashboard() {
  if (!getUser()) return;
  const listings = savedAds().map(getProduct).filter(Boolean);
  document.getElementById('buyer-content').innerHTML = dashboardHeader('buyer', 'Saved ads', 'Keep the ads you like and contact sellers when you are ready.') + `<div class="dash-actions"><button class="dash-button secondary" onclick="navigate('inbox')">My messages</button></div><div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 mt-6">${listings.length ? listings.map(p => productCard(p, `navigate('product',${Number(p.id)})`)).join('') : dashboardEmpty('Nothing saved yet', 'Browse the ads and save the ones you want to revisit.', 'Browse ads', "navigate('browse')")}</div>`;
}
function sellerPhone(p) {
  const phone = p.sellerId === getUser()?.uid ? getStoreSettings().contactPhone : p.contactPhone;
  const digits = String(phone || '').replace(/\D/g, '');
  const normal = digits.startsWith('0') ? '260' + digits.slice(1) : digits.length === 9 ? '260' + digits : digits;
  return /^260[579]\d{8}$/.test(normal) ? normal : '';
}
function contactButtons(p, compact = false) {
  const phone = sellerPhone(p);
  const stopped = 'event.stopPropagation();';
  return `<div class="classified-contact ${compact ? 'compact' : ''}">${phone && p.status !== 'sold' ? `<a class="dash-button secondary" href="tel:+${phone}" onclick="${stopped}trackContact(${Number(p.id)},'call')">Call</a><a class="dash-button secondary" href="https://wa.me/${phone}?text=${encodeURIComponent('Hello, I saw your ad on Pasampo: ' + p.title)}" target="_blank" rel="noopener noreferrer" onclick="${stopped}trackContact(${Number(p.id)},'whatsapp')">WhatsApp</a>` : '<span class="dash-footnote">' + (p.isDemo ? 'Sample ad. No seller contact.' : p.status === 'sold' ? 'This item is sold.' : 'Seller phone unavailable.') + '</span>'}<button class="dash-button primary" ${p.isDemo || p.status === 'sold' ? 'disabled' : ''} onclick="${stopped}openMessage(${Number(p.id)})">Message seller</button></div>`;
}
function trackContact(id, method) {
  const owned = getSavedListings();
  const p = owned.find(item => item.id === id);
  if (p) storageSet('pasampo_listings', owned.map(item => item.id === id ? { ...item, contact_clicks: Number(item.contact_clicks || 0) + 1 } : item));
}
function productCard(p, onclick) {
  return `<article class="market-item card-hover"><button onclick="${onclick}"><div class="photo-tile"><img src="${dashboardImage(imagesFor(p)[0])}" alt="${escapeDashboardText(p.title)}" loading="lazy"><span class="item-tag">${p.isDemo ? 'Sample ad' : p.status === 'sold' ? 'Sold' : 'Available'}</span></div><div class="p-4"><h3 class="lc2">${escapeDashboardText(p.title)}</h3><strong class="item-price">K ${p.price.toLocaleString()}</strong><p class="item-location">${listingIcon('map-pin')}${escapeDashboardText(p.loc)}</p><p class="item-store">${escapeDashboardText(p.store)}</p>${p.isDemo ? '' : sellerBadgeLabel(p)}</div></button><div class="item-actions">${p.isDemo ? '<p>Illustrative listing</p>' : contactButtons(p, true)}<button class="dash-text-button" onclick="toggleFavourite(${Number(p.id)})">${savedAds().includes(p.id) ? 'Remove saved ad' : 'Save ad'}</button></div></article>`;
}
function renderPlans() {
  const plans = [
    { name: 'Free', price: 'K0', period: '', copy: 'A place to start selling.', features: ['Up to 5 active ads', 'Your own store profile', 'Direct seller contact buttons'], action: '<button class="dash-button primary" onclick="navigate(\'store\')">Open your store</button>' },
    { name: 'Premium', price: 'K500', period: '/ month', copy: 'More room for your stock. Not open yet.', features: ['Up to 30 active ads', 'Replace and update your ads', 'Monthly seller plan'], action: '<button class="dash-button secondary" disabled>Not available yet</button>' },
    { name: 'Boost an ad', price: 'K20', period: 'proposed / 7 days', copy: 'Extra visibility. This price is being tested.', features: ['Planned category placement', 'Proposed 7-day duration', 'No payment taken yet'], action: '<button class="dash-button secondary" disabled>Not available yet</button>' }
  ];
  document.getElementById('plans-content').innerHTML = '<div class="dash-heading"><div><h1>Seller plans</h1><p>Start with five free ads. Paid services will open after Lenco is connected.</p></div><button class="dash-button secondary" onclick="navigate(\'browse\')">Browse ads</button></div><div class="classified-plans">' + plans.map(plan => '<section><h2>' + plan.name + '</h2><strong>' + plan.price + ' <small>' + plan.period + '</small></strong><p>' + plan.copy + '</p><ul class="plan-features">' + plan.features.map(feature => '<li><img src="assets/icons/check.svg" alt="">' + feature + '</li>').join('') + '</ul>' + plan.action + '</section>').join('') + '</div><section class="classified-safety"><h2>Item payments stay between you and the buyer.</h2><p>Browsing and contacting sellers is free. Pasampo does not collect money for goods or take a commission on your item sales.</p><h2>ID checks and help selling</h2><p>Identity checks and help with photos or ad writing are planned seller services. Paying for an ID check will not buy an earned review badge. Prices will be published before these services open.</p></section>';
}
function renderSafety() {
  document.getElementById('safety-content').innerHTML = `<div class="dash-heading"><div><p class="dash-eyebrow">Buying and selling safely</p><h1>Meet. Inspect. Then pay.</h1></div><button class="dash-button secondary" onclick="navigate('browse')">Browse ads</button></div><div class="classified-safety"><h2>For buyers</h2><ul><li>Meet somewhere public and take someone with you when possible.</li><li>Check the item, ownership documents and seller details before paying.</li><li>A very low price can be a warning. Ask questions and compare similar items.</li><li>Do not send deposits for unseen goods or pay unexpected courier fees.</li><li>Keep your messages and payment records.</li></ul><h2>For sellers</h2><ul><li>Use clear photos and describe faults honestly.</li><li>Confirm payment in your own banking or wallet app. Screenshots are not proof.</li><li>Keep PINs, passwords and SMS codes private.</li><li>Report suspicious messages or ads.</li></ul><p>Pasampo connects buyers and sellers. Item payments and handovers are arranged directly between them. An ID check does not guarantee an item or a transaction.</p></div>`;
}
function renderIdentityStatus() {
  document.getElementById('kyc-steps').innerHTML = '';
  document.getElementById('kyc-form').innerHTML = `<section class="classified-safety"><h2>Identity checks are not open yet</h2><p>Secure document storage and the review team must be connected before we can accept NRC or passport images. Please do not send identity documents through messages.</p><p>An approved identity review will show “ID checked”. The earned review badge will still need at least 100 reviews with an average of 4 stars.</p><button class="dash-button secondary" onclick="navigate('store')">Seller Dashboard</button></section>`;
}
function renderReport(id) {
  const p = getProduct(id);
  if (!p) { navigate('browse'); return; }
  document.getElementById('report-content').innerHTML = `<form class="dash-listing-form" onsubmit="submitAdReport(event,${Number(id)})"><h1>Report this ad</h1><p>${escapeDashboardText(p.title)}</p><label for="report-reason">What is wrong?</label><select id="report-reason"><option>Suspected scam</option><option>Misleading photos or description</option><option>Prohibited item</option><option>Duplicate or spam</option><option>Other</option></select><label for="report-detail">Details (optional)</label><textarea id="report-detail" maxlength="1000" rows="4"></textarea><p class="dash-footnote">Reporting is a local preview for now. Submissions are saved on this device and are not sent to a moderation team.</p><div class="dash-form-footer"><button type="button" class="dash-button secondary" onclick="navigate('product',${Number(id)})">Cancel</button><button class="dash-button primary">Save report preview</button></div><p id="report-result" role="status"></p></form>`;
}
function submitAdReport(event, id) {
  event.preventDefault();
  if (!requireAuth('report', id)) return;
  const reports = storageGet('pasampo_reports', []);
  reports.unshift({ id: Date.now(), listingId: id, reporterId: getUser().uid, reason: document.getElementById('report-reason').value, detail: document.getElementById('report-detail').value.trim(), status: 'local-preview', createdAt: new Date().toISOString() });
  document.getElementById('report-result').textContent = storageSet('pasampo_reports', reports) ? 'Report saved on this device. Moderation is not connected yet.' : 'Could not save the report. Please try again.';
}
function renderAdmin() {
  const reports = storageGet('pasampo_reports', []);
  document.getElementById('admin-content').innerHTML = `<div class="classified-safety"><h2>Moderation workspace preview</h2><p>Shared verification, reports, bans and seller-service revenue need the Supabase backend and administrator permissions. No real moderation action or payment is being processed here.</p></div><h2 class="font-bold my-5">Reports saved by this account on this device</h2>${reports.length ? reports.map(r => `<article class="dash-row"><div><strong>${escapeDashboardText(r.reason)}</strong><p>${escapeDashboardText(r.detail)}</p><p class="dash-footnote">Ad ${Number(r.listingId)} · ${escapeDashboardText(r.status)}</p></div></article>`).join('') : '<p class="text-sm text-gray-500">No local report previews.</p>'}`;
}
function setListingStatus(id, status) {
  if (!getUser() || !['active', 'sold'].includes(status)) return;
  const listings = getSavedListings();
  const store = getStoreSettings();
  const active = listings.filter(p => (p.status || 'active') === 'active').length;
  const p = listings.find(p => p.id === id);
  if (!p) return;
  const limit = store.plan === 'premium' ? PREMIUM_LIMIT : FREE_LIMIT;
  if (status === 'active' && p.status === 'sold' && active >= limit) { showToast(`Your plan allows ${limit} active ads.`, 'warning'); return; }
  storageSet('pasampo_listings', listings.map(p => p.id === id ? { ...p, status, renewedAt: status === 'active' ? Date.now() : p.renewedAt } : p));
  renderSellerDashboard();
}
function renderHomeLists() {
  const listings = activeListings();
  document.getElementById('home-categories').innerHTML = CATS.filter(c => c.id !== 'all').map(c => `<button class="cat-card category-photo text-left" onclick="navigate('browse','${c.id}')"><img src="${dashboardImage(CAT_IMAGES[c.id])}" alt="${escapeDashboardText(c.name)}"><span class="block p-3 text-sm font-semibold">${escapeDashboardText(c.name)}</span></button>`).join('');
  document.getElementById('home-latest').innerHTML = listings.slice(0,4).map(p => productCard(p, `navigate('product',${Number(p.id)})`)).join('');
  document.getElementById('home-trending').innerHTML = listings.slice(4,8).map(p => productCard(p, `navigate('product',${Number(p.id)})`)).join('');
}
