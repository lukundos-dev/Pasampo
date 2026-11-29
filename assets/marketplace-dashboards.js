let buyerTab = 'saved';
let sellerTab = 'listings';
let storeMedia = null;
let listingDraft = null;
let imageReadsPending = 0;

function escapeDashboardText(value) {
  return String(value ?? '').replace(/[&<>"']/g, char => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[char]));
}
function dashboardImage(url) {
  return /^(https:\/\/|data:image\/(png|jpeg|webp);base64,)/i.test(url || '') ? escapeDashboardText(url) : 'assets/pasampo-logo.png';
}
function dashboardIcon(name) {
  const paths = {
    bag:'<path d="M6 7h12l2 14H4L6 7Z"/><path d="M9 7V5a3 3 0 0 1 6 0v2"/>',
    store:'<path d="M3 9h18l-2-6H5L3 9Z"/><path d="M4 9v12h16V9M9 21v-8h6v8"/>',
    plus:'<path d="M12 5v14M5 12h14"/>',
    edit:'<path d="m16 3 5 5-12 12-6 1 1-6L16 3Z"/>',
    trash:'<path d="M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7M14 10v7"/>',
    arrow:'<path d="M19 12H5m6-6-6 6 6 6"/>',
    image:'<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8" cy="8" r="1"/><path d="m3 17 5-5 4 4 4-6 5 7"/>',
    check:'<path d="m5 12 4 4L19 6"/>'
  };
  return `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name] || paths.bag}</svg>`;
}
function dashboardHeader(kind, title, description) {
  const seller = kind === 'seller';
  return `<div class="dash-heading"><div><p class="dash-eyebrow">${seller ? 'Seller workspace' : 'Buyer account'}</p><h1>${escapeDashboardText(title)}</h1><p>${escapeDashboardText(description)}</p></div><div class="dash-actions"><button class="dash-button secondary" onclick="navigate('browse')">Browse marketplace</button><button class="dash-button secondary" onclick="navigate('${seller ? 'buyer' : 'store'}')">${dashboardIcon(seller ? 'bag' : 'store')}${seller ? 'Saved ads' : 'Seller Dashboard'}</button></div></div>`;
}

function dashboardEmpty(title, message, action, handler) {
  return `<div class="dash-empty">${dashboardIcon('bag')}<h2>${title}</h2><p>${message}</p><button class="dash-button primary" onclick="${handler}">${action}</button></div>`;
}
function renderSellerDashboard() {
  if (!getUser()) return;
  const store = getStoreSettings();
  if (!store.created) sellerTab = 'settings';
  const listings = getSavedListings();
  const limit = store.plan === 'premium' ? PREMIUM_LIMIT : FREE_LIMIT;
  const activeCount = listings.filter(p => (p.status || 'active') === 'active').length;
  document.getElementById('store-content').innerHTML = dashboardHeader('seller', store.created ? store.name : 'Your Seller Dashboard', store.created ? 'Manage your store and keep your listings up to date.' : 'Set up your store, then add your first item.') + `
    <div class="dash-tabs" role="tablist" aria-label="Seller workspace"><button role="tab" aria-selected="${sellerTab === 'listings'}" ${!store.created ? 'disabled' : ''} onclick="sellerTab='listings';renderSellerDashboard()">Listings <span>${activeCount}/${limit}</span></button><button role="tab" aria-selected="${sellerTab === 'settings'}" onclick="sellerTab='settings';renderSellerDashboard()">${store.created ? 'Store profile' : 'Create store'}</button></div>
    ${sellerTab === 'settings' ? renderStoreSetup(store) : `
      <div class="dash-store-strip">${store.logo ? `<img src="${dashboardImage(store.logo)}" alt="Store logo">` : dashboardIcon('store')}<div><h2>${escapeDashboardText(store.name)}</h2><p>${escapeDashboardText(store.catchphrase || 'Your store is ready.')}</p></div><button class="dash-button primary" onclick="startNewListing()">${dashboardIcon('plus')}Add item</button></div>
      ${listings.length ? `<div class="dash-inventory">${listings.map(p => `<article class="dash-row"><img src="${dashboardImage(imagesFor(p)[0])}" alt="${escapeDashboardText(p.title)}"><div class="dash-row-body"><h2>${escapeDashboardText(p.title)}</h2><p>${escapeDashboardText(CATS.find(c => c.id === p.cat)?.name || p.cat)} · ${escapeDashboardText(p.cond)}</p><strong>K ${p.price.toLocaleString()}</strong><p>${p.status === 'sold' ? 'Sold' : 'Active'} · ${Number(p.contact_clicks || 0)} contact clicks on this device</p></div><div class="dash-actions"><button class="dash-text-button" onclick="setListingStatus(${Number(p.id)},'${p.status === 'sold' ? 'active' : 'sold'}')">${p.status === 'sold' ? 'Renew ad' : 'Mark sold'}</button><button class="dash-text-button" onclick="navigate('plans')">Boost this ad</button><button class="dash-icon-button" title="Edit listing and price" aria-label="Edit ${escapeDashboardText(p.title)}" onclick="navigate('sell',${Number(p.id)})">${dashboardIcon('edit')}</button><button class="dash-icon-button danger" title="Delete listing" aria-label="Delete ${escapeDashboardText(p.title)}" onclick="requestListingDeletion(${Number(p.id)})">${dashboardIcon('trash')}</button></div></article>`).join('')}</div>` : dashboardEmpty('Add your first item', 'Upload photos, set a price and describe what you are selling.', 'Add item', 'startNewListing()')}
      <p class="dash-footnote">${activeCount} of ${limit} active listings · ${store.plan === 'premium' ? 'Premium' : 'Free plan'} · Identity review required</p>`}`;
}
function renderStoreSetup(store) {
  storeMedia = { logo: store.logo || '', cover: store.cover || '' };
  return `<form class="dash-store-form" onsubmit="saveDashboardStore(event)"><div class="dash-form-main"><h2>${store.created ? 'Store profile' : 'Create your store'}</h2><label for="ds-name">Store name</label><input id="ds-name" required maxlength="70" value="${escapeDashboardText(store.created ? store.name : '')}" placeholder="Your business or store name"><label for="ds-phone">Public seller phone (+260)</label><input id="ds-phone" required type="tel" placeholder="+260 97 1234567" value="${escapeDashboardText(store.contactPhone || getUser()?.phone || '')}"><p class="dash-footnote">Buyers can use this number to call or contact you on WhatsApp. SMS verification will be added with the backend.</p><label for="ds-colour">Brand colour</label><input id="ds-colour" type="color" value="${/^#[0-9a-f]{6}$/i.test(store.color) ? store.color : '#dc2626'}"><label for="ds-tagline">Catchphrase</label><input id="ds-tagline" maxlength="100" value="${escapeDashboardText(store.catchphrase)}" placeholder="A few words about your store"><label for="ds-bio">About your store</label><textarea id="ds-bio" rows="4" maxlength="1000" placeholder="What do you sell?">${escapeDashboardText(store.bio)}</textarea></div><div class="dash-form-media"><h2>Store images</h2>${['logo', 'cover'].map(kind => `<div class="dash-media-field"><label for="ds-${kind}">${kind === 'logo' ? 'Store logo' : 'Cover photo'}</label><img id="ds-${kind}-preview" class="${kind === 'cover' ? 'dash-cover-preview' : 'dash-logo-preview'}" src="${dashboardImage(storeMedia[kind])}" alt="${kind} preview"><input id="ds-${kind}" type="file" accept="image/jpeg,image/png,image/webp" onchange="uploadStoreMedia('${kind}',this)"><button type="button" class="dash-text-button muted" onclick="removeStoreMedia('${kind}')">Remove ${kind === 'logo' ? 'logo' : 'cover'}</button></div>`).join('')}<p>JPG, PNG or WebP. Up to 8 MB per image. Images are resized before saving.</p></div><div class="dash-form-footer"><p id="ds-error" role="alert"></p><button class="dash-button primary" type="submit">${dashboardIcon('check')}${store.created ? 'Save store' : 'Create store'}</button></div></form>`;
}
function readDashboardImage(file) {
  return new Promise((resolve, reject) => {
    if (!file || !['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) return reject(new Error('Choose a JPG, PNG or WebP image.'));
    if (file.size > 8 * 1024 * 1024) return reject(new Error('Choose an image smaller than 8 MB.'));
    const reader = new FileReader();
    reader.onload = () => {
      const image = new Image();
      image.onerror = () => reject(new Error('This image could not be opened. Choose another photo.'));
      image.onload = () => {
        const canvas = document.createElement('canvas');
        const scale = Math.min(1, 1200 / Math.max(image.width, image.height));
        canvas.width = Math.max(1, Math.round(image.width * scale));
        canvas.height = Math.max(1, Math.round(image.height * scale));
        const context = canvas.getContext('2d');
        if (!context) { reject(new Error('Your browser could not prepare this image.')); return; }
        context.fillStyle = '#ffffff';
        context.fillRect(0, 0, canvas.width, canvas.height);
        context.drawImage(image, 0, 0, canvas.width, canvas.height);
        let quality = 0.85;
        let result = canvas.toDataURL('image/jpeg', quality);
        while (result.length > 150 * 1024 * 4 / 3 && quality > 0.35) {
          quality -= 0.1;
          result = canvas.toDataURL('image/jpeg', quality);
        }
        resolve(result);
      };
      image.src = reader.result;
    };
    reader.onerror = () => reject(new Error('Could not read the image. Please try again.'));
    reader.readAsDataURL(file);
  });
}
async function uploadStoreMedia(kind, input) {
  const file = input.files[0];
  if (!file) return;
  const owner = getUser()?.uid;
  const media = storeMedia;
  imageReadsPending++;
  try {
    const url = await readDashboardImage(file);
    if (getUser()?.uid !== owner || storeMedia !== media) return;
    media[kind] = url;
    document.getElementById(`ds-${kind}-preview`).src = url;
    document.getElementById('ds-error').textContent = '';
  } catch (error) {
    if (getUser()?.uid === owner && storeMedia === media) document.getElementById('ds-error').textContent = error.message;
  } finally { imageReadsPending = Math.max(0, imageReadsPending - 1); }
}
function removeStoreMedia(kind) {
  if (!storeMedia) return;
  storeMedia[kind] = '';
  document.getElementById(`ds-${kind}-preview`).src = 'assets/pasampo-logo.png';
  document.getElementById(`ds-${kind}`).value = '';
}
function saveDashboardStore(event) {
  event.preventDefault();
  if (!requireAuth('store')) return;
  const error = document.getElementById('ds-error');
  const name = document.getElementById('ds-name').value.trim();
  if (!name) { error.textContent = 'Enter a store name.'; return; }
  if (imageReadsPending) { error.textContent = 'Please wait for your images to finish loading.'; return; }
  const phone = document.getElementById('ds-phone').value.trim();
  const digits = phone.replace(/\D/g, '');
  const normal = digits.startsWith('0') ? '260' + digits.slice(1) : digits.length === 9 ? '260' + digits : digits;
  if (!/^260[579]\d{8}$/.test(normal)) { error.textContent = 'Enter a valid Zambian contact number.'; return; }
  const colour = document.getElementById('ds-colour').value;
  const store = { ...getStoreSettings(), name, contactPhone: '+' + normal, color: /^#[0-9a-f]{6}$/i.test(colour) ? colour : '#dc2626', catchphrase: document.getElementById('ds-tagline').value.trim(), bio: document.getElementById('ds-bio').value.trim(), ...storeMedia, created: true, isSeller: true };
  if (!storageSet('pasampo_store', store)) { error.textContent = 'Could not save. Try smaller images or free some browser storage.'; return; }
  const renamed = getSavedListings().map(p => ({ ...p, store: name, contactPhone: '+' + normal }));
  storageSet('pasampo_listings', renamed);
  sellerTab = 'listings';
  renderAuthBtn();
  renderSellerDashboard();
}
function startNewListing() {
  if (!getUser()) { requireAuth('store'); return; }
  const store = getStoreSettings();
  if (!store.created) { navigate('store'); return; }
  const limit = store.plan === 'premium' ? PREMIUM_LIMIT : FREE_LIMIT;
  if (getSavedListings().filter(p => (p.status || 'active') === 'active').length >= limit) { showToast(`You have reached your ${limit}-item limit. Edit or remove an existing item.`, 'warning'); return; }
  navigate('sell');
}
function renderListingEditor(id) {
  const saved = id ? getSavedListings().find(p => String(p.id) === String(id)) : null;
  if (id && !saved) { navigate('store'); return; }
  listingDraft = saved ? { ...saved, images: [...(saved.images || [])] } : { title: '', desc: '', price: '', cat: 'phones', cond: 'New', loc: 'Lusaka', images: [] };
  document.getElementById('sell-steps').innerHTML = '';
  document.getElementById('sell-form').innerHTML = `<form class="dash-listing-form" onsubmit="saveDashboardListing(event)"><button type="button" class="dash-text-button muted" onclick="navigate('store')">${dashboardIcon('arrow')}Seller Dashboard</button><h1>${saved ? 'Edit item' : 'Add an item'}</h1><p>Photos and details help buyers know what to expect.</p><label for="dl-title">Item name</label><input id="dl-title" required maxlength="80" value="${escapeDashboardText(listingDraft.title)}"><div class="dash-field-grid"><div><label for="dl-category">Category</label><select id="dl-category" onchange="updateDashboardPrice()">${CATS.filter(c => c.id !== 'all').map(c => `<option value="${c.id}" ${c.id === listingDraft.cat ? 'selected' : ''}>${escapeDashboardText(c.name)}</option>`).join('')}</select></div><div><label for="dl-condition">Condition</label><select id="dl-condition">${['New', 'Like New', 'Good', 'Fair'].map(c => `<option ${c === listingDraft.cond ? 'selected' : ''}>${c}</option>`).join('')}</select></div></div><label for="dl-description">Description</label><textarea id="dl-description" required rows="4" maxlength="3000">${escapeDashboardText(listingDraft.desc)}</textarea><label for="s-price">Price (K)</label><input id="s-price" required type="number" min="0.01" step="0.01" value="${listingDraft.price}" oninput="updateDashboardPrice()"><div id="price-widget"></div><label for="dl-location">Item location</label><select id="dl-location" required>${locationSelectOptions(listingDraft.loc)}</select><label for="dl-images">Item photos (up to 6)</label><input id="dl-images" type="file" accept="image/jpeg,image/png,image/webp" multiple onchange="uploadListingPhotos(this)"><div id="dl-previews" class="dash-photo-grid"></div><p id="dl-error" class="dash-error" role="alert"></p><div class="dash-form-footer"><button type="button" class="dash-button secondary" onclick="navigate('store')">Cancel</button><button class="dash-button primary" type="submit">${saved ? 'Save changes' : 'Publish item'}</button></div></form>`;
  renderDashboardPhotos();
  updateDashboardPrice();
}
function updateDashboardPrice() {
  sellCat = document.getElementById('dl-category').value;
  if (Number(document.getElementById('s-price').value) > 0) updatePriceWidget();
  else document.getElementById('price-widget').innerHTML = '';
}
function renderDashboardPhotos() {
  document.getElementById('dl-previews').innerHTML = listingDraft.images.map((url, i) => `<div><img src="${dashboardImage(url)}" alt="Item photo ${i + 1}"><button type="button" class="dash-icon-button" title="Remove photo" aria-label="Remove photo ${i + 1}" onclick="listingDraft.images.splice(${i},1);renderDashboardPhotos()">${dashboardIcon('trash')}</button></div>`).join('');
}
async function uploadListingPhotos(input) {
  const draft = listingDraft;
  const owner = getUser()?.uid;
  if (!owner || !draft) return;
  const files = Array.from(input.files);
  if (files.length + draft.images.length > 6) { document.getElementById('dl-error').textContent = 'You can add up to 6 photos.'; return; }
  imageReadsPending++;
  try {
    const urls = await Promise.all(files.map(readDashboardImage));
    if (getUser()?.uid !== owner || listingDraft !== draft) return;
    if (urls.length + draft.images.length > 6) throw new Error('You can add up to 6 photos.');
    draft.images.push(...urls);
    renderDashboardPhotos();
    document.getElementById('dl-error').textContent = '';
  } catch (error) {
    if (getUser()?.uid === owner && listingDraft === draft) document.getElementById('dl-error').textContent = error.message;
  } finally { imageReadsPending = Math.max(0, imageReadsPending - 1); input.value = ''; }
}
function saveDashboardListing(event) {
  event.preventDefault();
  if (!requireAuth('sell') || !listingDraft || !getStoreSettings().created) return;
  const error = document.getElementById('dl-error');
  const title = document.getElementById('dl-title').value.trim();
  const desc = document.getElementById('dl-description').value.trim();
  const price = Number(document.getElementById('s-price').value);
  const cat = document.getElementById('dl-category').value;
  const loc = document.getElementById('dl-location').value.trim();
  if (!LUSAKA_AREAS.some(area => loc === area || loc === 'Lusaka, ' + area)) { error.textContent = 'Choose an area in Lusaka.'; return; }
  if (!title || !desc || !loc || !Number.isFinite(price) || price <= 0 || !CATS.some(c => c.id === cat && c.id !== 'all')) { error.textContent = 'Enter a name, description, category, location and valid price.'; return; }
  if (imageReadsPending) { error.textContent = 'Please wait for your photos to finish loading.'; return; }
  if (!listingDraft.images.length) { error.textContent = 'Add at least one photo of your item.'; return; }
  const store = getStoreSettings();
  const listings = getSavedListings();
  const existing = listingDraft.id ? listings.find(p => p.id === listingDraft.id) : null;
  if (listingDraft.id && !existing) { error.textContent = 'This item is no longer available to edit.'; return; }
  const limit = store.plan === 'premium' ? PREMIUM_LIMIT : FREE_LIMIT;
  if (!existing && listings.filter(p => (p.status || 'active') === 'active').length >= limit) { error.textContent = `Your store allows ${limit} active items. Remove an item before adding another.`; return; }
  const product = { ...existing, id: existing?.id || Date.now(), title, desc, price: Math.round(price * 100) / 100, cat, cond: document.getElementById('dl-condition').value, loc, images: [...listingDraft.images], store: store.name, storeId: getUser().uid, sellerId: getUser().uid, identityVerified: false, rating: 0, reviews: 0, views: existing?.views || 0, posted: existing?.posted || 'Just now', status: existing?.status || 'active', contactPhone: store.contactPhone || '', contact_clicks: existing?.contact_clicks || 0, origPrice: null, prev: { avg: 0 } };
  const updated = existing ? listings.map(p => p.id === existing.id ? product : p) : [...listings, product];
  if (!storageSet('pasampo_listings', updated)) { error.textContent = 'Could not save. Use fewer or smaller photos and try again.'; return; }
  saveStoreSettings({ ...store, listingCount: updated.length });
  listingDraft = null;
  sellerTab = 'listings';
  navigate('store');
}
function requestListingDeletion(id) {
  const p = getSavedListings().find(item => item.id === id);
  if (!p) return;
  const row = document.getElementById('store-content');
  row.insertAdjacentHTML('afterbegin', `<div id="delete-confirmation" class="dash-delete-confirm" role="alert"><p>Remove <strong>${escapeDashboardText(p.title)}</strong> from your store?</p><div class="dash-actions"><button class="dash-button secondary" onclick="document.getElementById('delete-confirmation').remove()">Keep item</button><button class="dash-button primary" onclick="deleteDashboardListing(${Number(id)})">Remove item</button></div></div>`);
}
function deleteDashboardListing(id) {
  if (!getUser()) return;
  const listings = getSavedListings().filter(p => p.id !== id);
  if (!storageSet('pasampo_listings', listings)) return;
  saveStoreSettings({ ...getStoreSettings(), listingCount: listings.length });
  renderSellerDashboard();
}
function renderPublicMerchant(id) {
  const products = allProducts().filter(p => p.storeId === id);
  const p = products[0];
  const ownStore = id === getUser()?.uid ? getStoreSettings() : null;
  document.getElementById('merchant-content').innerHTML = p ? `<div class="dash-public-store">${ownStore?.cover ? `<img class="dash-public-cover" src="${dashboardImage(ownStore.cover)}" alt="Store cover">` : ''}<div class="dash-heading">${ownStore?.logo ? `<img class="dash-public-logo" src="${dashboardImage(ownStore.logo)}" alt="Store logo">` : ''}<div><p class="dash-eyebrow">Seller storefront</p><h1>${escapeDashboardText(p.store)}</h1><p>${escapeDashboardText(ownStore?.catchphrase || p.loc)}</p>${sellerBadgeLabel(p)}</div><button class="dash-button secondary" onclick="navigate('browse')">Browse marketplace</button></div><div class="grid grid-cols-2 md:grid-cols-3 gap-4">${products.map(p => productCard(p, `navigate('product',${Number(p.id)})`)).join('')}</div></div>` : dashboardEmpty('Store unavailable', 'This store has no available items.', 'Browse items', "navigate('browse')");
}
window.addEventListener('pasampo-session-change', event => {
  if (event.detail.previousUid !== event.detail.uid || !event.detail.uid) {
    buyerTab = 'saved'; sellerTab = 'listings'; storeMedia = null; listingDraft = null;
  }
});
