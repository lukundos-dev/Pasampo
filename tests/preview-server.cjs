// Local UI checks use mock accounts and never contact live authentication.
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const port = Number(process.env.PASAMPO_PREVIEW_PORT || 8778);
http.createServer((req, res) => {
  const url = new URL(req.url, 'http://127.0.0.1');
  if (url.pathname === '/__qa') {
    let html = fs.readFileSync(path.join(root, 'pasampo.html'), 'utf8');
    const uid = ['buyer', 'seller'].includes(url.searchParams.get('account')) ? url.searchParams.get('account') : null;
    const mock = `<script>
      let qaUser = ${uid ? JSON.stringify({ id: 'qa-' + uid, user_metadata: { full_name: 'Test ' + uid }, email: uid + '@example.test' }) : 'null'};
      let qaCallback;
      const qaSession = () => qaUser ? { user: qaUser, access_token: 'qa-only' } : null;
      const qaAuth = {
        onAuthStateChange(callback) { qaCallback=callback; setTimeout(()=>callback('INITIAL_SESSION',qaSession()),0); },
        async getUser() { return { data: { user: qaUser } }; },
        async signInWithPassword({email}) { qaUser={id:'qa-buyer',email,user_metadata:{full_name:'Test buyer'}}; qaCallback('SIGNED_IN',qaSession()); return {data:{session:qaSession()}}; },
        async signUp() { return {data:{session:null}}; },
        async signOut() { qaUser=null; qaCallback('SIGNED_OUT',null); return {}; },
        async resetPasswordForEmail() { return {}; },
        async updateUser() { return {}; }
      };
      window.PasampoSupabaseConfig={...window.PasampoSupabaseConfig,authProvider:'supabase'};
      window.supabase={createClient:()=>({auth:qaAuth})};
    </script>`;
    html = html.replace(/<script src="https:\/\/cdn.jsdelivr.net\/npm\/@supabase\/supabase-js[^>]+><\/script>/, mock);
    res.writeHead(200, { 'Content-Type': 'text/html', 'Cache-Control': 'no-store' });
    res.end(html);
    return;
  }
  let file;
  try { file = path.resolve(root, '.' + decodeURIComponent(url.pathname === '/' ? '/index.html' : url.pathname)); }
  catch (_) { res.writeHead(400); res.end(); return; }
  if (!file.startsWith(root + path.sep)) { res.writeHead(403); res.end(); return; }
  try {
    const type = { '.html':'text/html', '.js':'text/javascript', '.css':'text/css', '.png':'image/png', '.jpg':'image/jpeg', '.webp':'image/webp', '.svg':'image/svg+xml' }[path.extname(file)] || 'application/octet-stream';
    const content = fs.readFileSync(file);
    res.writeHead(200, { 'Content-Type': type, 'Cache-Control': 'no-store' });
    res.end(content);
  } catch (_) { res.writeHead(404); res.end(); }
}).listen(port, '127.0.0.1', () => console.log('Local preview: http://127.0.0.1:' + port + '/__qa'));
