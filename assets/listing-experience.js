const LUSAKA_AREAS = [
  'Arcades', 'Avondale', 'Central Business District', 'Chalala', 'Chelstone',
  'Chilenje', 'Emmasdale', 'Garden', 'Ibex Hill', 'Kabulonga', 'Kabwata',
  'Kalingalinga', 'Kamwala', 'Libala', 'Makeni', 'Matero', 'Meanwood',
  'Northmead', 'Olympia', 'PHI', 'Rhodes Park', 'Roma', 'Salama Park', 'Woodlands'
];
let adPhotoIndex = 0;
let adGalleryId = null;
let browseLayout = 'grid';
let locationReturnFocus = null;

function listingIcon(name) {
  return '<img class="listing-icon" src="assets/icons/' + name + '.svg" alt="" aria-hidden="true">';
}
function areaMatches(location, area) {
  const normalized = String(location || '').toLowerCase();
  if (String(area).toLowerCase() === 'central business district') return normalized.includes('central business district') || /\bcbd\b/.test(normalized);
  return !area || normalized.includes(area.toLowerCase());
}
function locationLabel() { return document.getElementById('browse-area')?.value || 'All Lusaka'; }
function syncLocationLabels() {
  document.querySelectorAll('[data-location-label]').forEach(el => { el.textContent = locationLabel(); });
}
function openLocationPicker() {
  locationReturnFocus = document.activeElement;
  const search = document.getElementById('location-search');
  search.value = '';
  renderLocationAreas();
  document.getElementById('location-dialog').showModal();
}
function closeLocationPicker() {
  document.getElementById('location-dialog').close();
  locationReturnFocus?.focus?.();
}
function renderLocationAreas() {
  const query = document.getElementById('location-search').value.trim().toLowerCase();
  const ads = activeListings().filter(p => typeof browseCat === 'undefined' || browseCat === 'all' || p.cat === browseCat);
  const areas = LUSAKA_AREAS.filter(area => area.toLowerCase().includes(query));
  const selected = locationLabel();
  document.getElementById('location-results').innerHTML = areas.length ? areas.map(area => {
    const matching = ads.filter(p => areaMatches(p.loc, area));
    const real = matching.filter(p => !p.isDemo).length;
    const sample = matching.length - real;
    const count = real ? real + (real === 1 ? ' ad' : ' ads') : sample ? sample + ' sample ' + (sample === 1 ? 'ad' : 'ads') : 'No ads yet';
    return '<button type="button" class="area-choice" aria-pressed="' + (selected === area) + '" onclick="chooseLocation(' + LUSAKA_AREAS.indexOf(area) + ')"><span><strong>' + escapeDashboardText(area) + '</strong><small>' + count + '</small></span>' + listingIcon(selected === area ? 'check' : 'chevron-right') + '</button>';
  }).join('') : '<p class="location-empty">No matching area. Try another name.</p>';
  document.getElementById('all-lusaka-choice').setAttribute('aria-pressed', String(selected === 'All Lusaka'));
}
function chooseLocation(index) {
  if (index !== -1 && !LUSAKA_AREAS[index]) return;
  document.getElementById('browse-area').value = index === -1 ? '' : LUSAKA_AREAS[index];
  syncLocationLabels();
  closeLocationPicker();
  if (currentPage !== 'browse') navigate('browse');
  else renderBrowseGrid();
}
function locationSelectOptions(current) {
  const area = String(current || '').replace(/^Lusaka,?\s*/i, '');
  return '<option value="">Choose a Lusaka area</option>' +
    LUSAKA_AREAS.map(name => '<option value="Lusaka, ' + name + '" ' + (name === area ? 'selected' : '') + '>' + name + '</option>').join('');
}
function resetBrowseFilters() {
  ['browse-search', 'browse-area', 'browse-min', 'browse-max'].forEach(id => { document.getElementById(id).value = ''; });
  document.getElementById('browse-sort').value = 'newest';
  browseCat = 'all';
  renderBrowseCats();
  renderBrowseGrid();
  syncLocationLabels();
}
function setBrowseLayout(layout) {
  if (!['grid', 'list'].includes(layout)) return;
  browseLayout = layout;
  const grid = document.getElementById('browse-grid');
  grid.classList.toggle('ads-list-view', layout === 'list');
  ['grid', 'list'].forEach(mode => document.getElementById('view-' + mode).setAttribute('aria-pressed', String(mode === layout)));
}
function renderProduct() {
  const p = getProduct(currentProduct);
  if (!p) { navigate('browse'); return; }
  if (adGalleryId !== p.id) { adPhotoIndex = 0; adGalleryId = p.id; }
  const photos = imagesFor(p);
  if (adPhotoIndex >= photos.length) adPhotoIndex = 0;
  const category = CATS.find(c => c.id === p.cat)?.name || p.cat;
  const phone = sellerPhone(p);
  const unavailable = p.isDemo || p.status === 'sold';
  const saved = savedAds().includes(p.id);
  document.getElementById('product-content').innerHTML = `
    <nav class="ad-breadcrumb" aria-label="Breadcrumb">
      <button onclick="navigate('browse')">All ads</button><span>/</span>
      <button onclick="navigate('browse','${p.cat}')">${escapeDashboardText(category)}</button><span>/</span>
      <span aria-current="page">${escapeDashboardText(p.title)}</span>
    </nav>
    <div class="ad-detail-layout">
      <div class="ad-primary">
        <section class="ad-gallery" aria-label="Product photos" tabindex="0" onkeydown="if(event.key==='ArrowRight'){event.preventDefault();moveAdPhoto(1)}if(event.key==='ArrowLeft'){event.preventDefault();moveAdPhoto(-1)}">
          <div class="ad-photo-stage">
            <button class="ad-photo-open" onclick="openAdPhoto()" aria-label="Open full size photo"><img id="ad-main-photo" src="${dashboardImage(photos[adPhotoIndex])}" alt="${escapeDashboardText(p.title)} - photo ${adPhotoIndex + 1}" fetchpriority="high"></button>
            <span class="ad-photo-label">${p.isDemo ? 'Sample ad' : p.status === 'sold' ? 'Sold' : 'Available'}</span>
            <button class="ad-save-button icon-control" title="${saved ? 'Remove saved ad' : 'Save ad'}" aria-label="${saved ? 'Remove saved ad' : 'Save ad'}" aria-pressed="${saved}" onclick="toggleFavourite(${Number(p.id)})">${listingIcon('bookmark')}</button>
            <button class="ad-photo-arrow previous icon-control" title="Previous photo" aria-label="Previous photo" onclick="moveAdPhoto(-1)" ${photos.length < 2 ? 'disabled' : ''}>${listingIcon('chevron-left')}</button>
            <button class="ad-photo-arrow next icon-control" title="Next photo" aria-label="Next photo" onclick="moveAdPhoto(1)" ${photos.length < 2 ? 'disabled' : ''}>${listingIcon('chevron-right')}</button>
            <span id="ad-photo-count" class="ad-photo-count" aria-live="polite">${adPhotoIndex + 1} / ${photos.length}</span>
            <button class="ad-expand icon-control" title="Open full size photo" aria-label="Expand photo" onclick="openAdPhoto()">${listingIcon('expand')}</button>
          </div>
          <div class="ad-photo-strip">${photos.map((url, i) => `<button onclick="selectAdPhoto(${Number(p.id)},${i})" aria-label="View photo ${i + 1}" aria-pressed="${i === adPhotoIndex}"><img src="${dashboardImage(url)}" alt="" loading="lazy"></button>`).join('')}</div>
        </section>
        <section class="ad-summary">
          <div class="ad-title-row"><h1>${escapeDashboardText(p.title)}</h1><span class="ad-condition">${escapeDashboardText(p.cond)}</span></div>
          <p class="ad-location">${listingIcon('map-pin')}${escapeDashboardText(p.loc)}</p>
          ${p.isDemo ? '<p class="ad-sample-note">Sample ad with illustrative photos. This is not a real offer.</p>' : ''}
        </section>
        <section class="ad-description">
          <dl class="ad-facts"><div><dt>Category</dt><dd>${escapeDashboardText(category)}</dd></div><div><dt>Condition</dt><dd>${escapeDashboardText(p.cond)}</dd></div><div><dt>Location</dt><dd>${escapeDashboardText(p.loc)}</dd></div></dl>
          <h2>Description</h2><p class="ad-body-copy">${escapeDashboardText(p.desc)}</p>
        </section>
      </div>
      <aside class="ad-sidebar" aria-label="Price and seller">
        <section class="ad-price-panel"><p class="ad-panel-eyebrow">Asking price</p><p class="ad-price">K ${p.price.toLocaleString('en-ZM')}</p><p class="ad-payment-note">Agree payment and handover directly with the seller.</p>
        ${phone && !unavailable ? `<a class="ad-action whatsapp" target="_blank" rel="noopener noreferrer" href="https://wa.me/${phone}?text=${encodeURIComponent('Hello, I saw your ad on Pasampo: ' + p.title)}" onclick="trackContact(${Number(p.id)},'whatsapp')">${listingIcon('message-circle')}Chat on WhatsApp</a>` : '<button class="ad-action" disabled>WhatsApp unavailable' + (p.isDemo ? ' for sample ads' : '') + '</button>'}</section>
        <section class="ad-seller-panel"><div class="ad-seller-heading"><span class="ad-seller-avatar">${listingIcon('store')}</span><div><p class="ad-panel-eyebrow">${p.isDemo ? 'Sample store' : 'Seller'}</p><h2>${escapeDashboardText(p.store)}</h2></div></div>
          ${p.isDemo ? '' : sellerBadgeLabel(p)}
          <button id="ad-show-contact" class="ad-action primary" onclick="revealSellerPhone(${Number(p.id)})" ${!phone || unavailable ? 'disabled' : ''}>${listingIcon('phone')}${p.isDemo ? 'Sample ad - no contact' : p.status === 'sold' ? 'Item sold' : !phone ? 'Contact unavailable' : 'Show contact'}</button>
          <div id="ad-phone-reveal" class="ad-phone-reveal"></div>
          <button class="ad-action" onclick="openMessage(${Number(p.id)})" ${unavailable ? 'disabled' : ''}>${listingIcon('message-circle')}Message seller</button>
          <button class="ad-store-link" onclick="navigate('merchant',getProduct(currentProduct).storeId)">View seller's store ${listingIcon('chevron-right')}</button>
        </section>
        <section class="ad-secondary-actions"><button onclick="toggleFavourite(${Number(p.id)})">${listingIcon('bookmark')}${saved ? 'Saved' : 'Save ad'}</button><button onclick="navigate('report',${Number(p.id)})">${listingIcon('flag')}Report ad</button></section>
        <section class="ad-safety-panel"><h2>Before you pay</h2><ul><li>Meet in a safe, public place.</li><li>Inspect the item and check it works.</li><li>Do not pay a deposit for unseen goods.</li><li>Keep your PIN and SMS codes private.</li></ul><button onclick="navigate('safety')">Read safety tips ${listingIcon('chevron-right')}</button></section>
      </aside>
    </div>`;
}
function selectAdPhoto(id, index) {
  const p = getProduct(id);
  if (!p || !Number.isInteger(index) || !imagesFor(p)[index]) return;
  adPhotoIndex = index;
  adGalleryId = p.id;
  const photos = imagesFor(p);
  const image = document.getElementById('ad-main-photo');
  image.src = photos[index];
  image.alt = p.title + ' - photo ' + (index + 1);
  document.getElementById('ad-photo-count').textContent = (index + 1) + ' / ' + photos.length;
  document.querySelectorAll('.ad-photo-strip button').forEach((button, i) => button.setAttribute('aria-pressed', String(i === index)));
  const dialog = document.getElementById('photo-dialog');
  if (dialog.open) {
    document.getElementById('full-ad-photo').src = photos[index];
    document.getElementById('full-ad-photo').alt = image.alt;
    document.getElementById('full-ad-photo-count').textContent = (index + 1) + ' / ' + photos.length;
  }
}
function moveAdPhoto(direction) {
  const p = getProduct(currentProduct);
  if (!p) return;
  const count = imagesFor(p).length;
  selectAdPhoto(p.id, (adPhotoIndex + direction + count) % count);
}
function openAdPhoto() {
  const p = getProduct(currentProduct);
  if (!p) return;
  document.getElementById('photo-dialog').showModal();
  selectAdPhoto(p.id, adPhotoIndex);
}
function revealSellerPhone(id) {
  const p = getProduct(id);
  const phone = p && sellerPhone(p);
  if (!phone || p.isDemo || p.status === 'sold') return;
  trackContact(id, 'reveal');
  document.getElementById('ad-phone-reveal').innerHTML = '<a href="tel:+' + phone + '">+' + phone + '</a>';
  document.getElementById('ad-show-contact').hidden = true;
}
