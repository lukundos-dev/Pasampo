(function (root) {
  'use strict';
  let listings = [];
  let pending = null;
  let status = 'idle';
  const categories = new Set(['phones', 'electronics', 'cars', 'shoes', 'appliances', 'fashion', 'jewellery']);

  function mapListing(row) {
    const id = Number(row.id);
    const price = Number(row.price);
    if (!Number.isSafeInteger(id) || id < 1000000000 || !Number.isFinite(price) || price <= 0 ||
        row.status !== 'active' || !categories.has(row.category) || !row.stores?.published ||
        typeof row.title !== 'string' || typeof row.store_id !== 'string') return null;
    return {
      id, price, title: row.title, desc: String(row.description || ''),
      cat: row.category, cond: String(row.condition || ''), loc: String(row.location || ''),
      storeId: row.store_id, store: String(row.stores.name || ''),
      contactPhone: String(row.stores.contact_phone || ''),
      images: (Array.isArray(row.photos) ? row.photos : []).filter(url => typeof url === 'string' && url.startsWith('https://')).slice(0, 6),
      status: 'active', source: 'supabase', isDemo: false,
      identityVerified: false, rating: 0, reviews: 0,
      posted: '', createdAt: row.created_at
    };
  }

  async function refresh() {
    if (pending) return pending;
    const config = root.PasampoSupabaseConfig;
    if (!config || typeof root.fetch !== 'function') return false;
    pending = (async function () {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 10000);
      status = 'loading';
      try {
        const query = new URLSearchParams({
          select: 'id,store_id,title,description,price,category,condition,location,photos,status,created_at,stores!inner(id,name,contact_phone,published)',
          status: 'eq.active', order: 'created_at.desc', limit: '100'
        });
        const response = await root.fetch(config.url + '/rest/v1/listings?' + query, {
          headers: { apikey: config.publishableKey, Accept: 'application/json' },
          signal: controller.signal, credentials: 'omit'
        });
        if (!response.ok) throw new Error('Catalogue request failed');
        const rows = await response.json();
        if (!Array.isArray(rows)) throw new Error('Invalid catalogue response');
        listings = rows.map(mapListing).filter(Boolean);
        status = 'ready';
        return true;
      } catch (_) {
        status = 'unavailable';
        return false;
      } finally {
        clearTimeout(timeout);
        root.dispatchEvent(new CustomEvent('pasampo-catalogue-change', { detail: { status } }));
      }
    })();
    try { return await pending; } finally { pending = null; }
  }

  root.PasampoCatalogue = Object.freeze({
    refresh,
    getListings: () => listings.map(p => ({ ...p, images: [...p.images] })),
    getStatus: () => status
  });
})(window);
