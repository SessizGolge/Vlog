/* straylab vlog – app.js (bölüm 1/2: temel, ikonlar, giriş, akış) */
const C = window.VLOG_CONFIG;
const $ = (s, el = document) => el.querySelector(s);
const app = $('#app');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const PAGE = 12;
const POST_SEL = '*, profiles!posts_user_id_fkey(username,display_name,avatar_url), likes(user_id), comments(count)';
const LEGACY_SEL = '*, profiles!posts_user_id_fkey(username,display_name,avatar_url), likes(user_id)';
const escLike = s => String(s).replace(/[\\%_]/g, '\\$&');

/* ---------- Çizilmiş ikonlar (24x24, çizgi) ---------- */
const P = {
  heart: '<path d="M12 20.5s-7.5-4.6-9.2-9.4C1.7 7.8 3.7 4.5 7 4.5c2 0 3.7 1.1 5 3 1.3-1.9 3-3 5-3 3.300 0 5.300 3.300 4.200 6.600C19.500 15.900 12 20.500 12 20.500z"/>',
  heartFill: '<path fill="currentColor" d="M12 20.5s-7.5-4.6-9.2-9.4C1.7 7.8 3.7 4.5 7 4.5c2 0 3.7 1.1 5 3 1.3-1.9 3-3 5-3 3.300 0 5.300 3.300 4.200 6.600C19.500 15.900 12 20.500 12 20.500z"/>',
  pin: '<path d="M12 21s-6.500-6-6.500-11a6.500 6.500 0 0 1 13 0c0 5-6.500 11-6.500 11z"/><circle cx="12" cy="10" r="2.400"/>',
  camera: '<path d="M4 8h3l1.500-2.500h7L17 8h3v11H4z"/><circle cx="12" cy="13" r="3.600"/>',
  image: '<rect x="3.500" y="4.500" width="17" height="15" rx="2.500"/><circle cx="9" cy="10" r="1.700"/><path d="m4.500 17.500 5-5 3.500 3.500 2.500-2.500 4 4"/>',
  trash: '<path d="M5 7h14M10 7V4.500h4V7M7 7l.8 12.500h8.400L17 7M10.500 11v5M13.500 11v5"/>',
  check: '<path d="m5 12.500 4.500 4.500L19 7.500"/>',
  tree: '<path d="M12 3 6.500 11h3L5.500 17h13l-4-6h3z"/><path d="M12 17v4"/>',
  shirt: '<path d="m8.500 4-5 3 2 4 2-1V20h9V10l2 1 2-4-5-3a3.500 3.500 0 0 1-7 0z"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.600 5.600 7 7M17 17l1.400 1.400M18.400 5.600 17 7M7 17l-1.400 1.400"/>',
  bowl: '<path d="M4 11h16a8 8 0 0 1-16 0z"/><path d="M9 4c-1 1.500 1 2.500 0 4M13 4c-1 1.500 1 2.500 0 4"/>',
  sparkle: '<path d="m12 3.500 1.800 5.500 5.700 2-5.700 2-1.800 5.500-1.800-5.500-5.700-2 5.700-2z"/>',
  cake: '<path d="M4 20h16v-6H4z"/><path d="M4 14c2 0 2-2 4-2s2 2 4 2 2-2 4-2 2 2 4 2"/><path d="M12 12V8"/><path d="M12 3.500c-1.200 1-1.200 2.800 0 3.500 1.200-.7 1.200-2.500 0-3.500z"/>',
  gift: '<rect x="4" y="9" width="16" height="11" rx="1.500"/><path d="M3 9h18M12 9v11"/><path d="M12 9C9 9 8 5.500 10.300 5.200 12 5 12 9 12 9zm0 0c3 0 4-3.500 1.700-3.800C12 5 12 9 12 9z"/>',
  compass: '<circle cx="12" cy="12" r="9"/><path d="m15.500 8.500-2 5-5 2 2-5z"/>',
  chat: '<path d="M4 5.500h16v10.500H10l-4.500 3.500V16H4z"/>',
  comment: '<path d="M20 11.500c0 4-3.600 7-8 7-1 0-2-.2-2.800-.5L5 19.500l1-3.500C4.700 14.900 4 13.300 4 11.500c0-4 3.600-7 8-7s8 3 8 7z"/>',
  share: '<path d="M12 15V4M8 8l4-4 4 4"/><path d="M5 13v6h14v-6"/>',
  send: '<path d="M21 3 10 14"/><path d="M21 3l-7 18-4-7-7-4z"/>',
  search: '<circle cx="11" cy="11" r="6.500"/><path d="m16 16 4.500 4.500"/>',
  userPlus: '<circle cx="10" cy="8" r="3.500"/><path d="M3.500 20c0-3.600 2.900-6 6.500-6s6.500 2.400 6.500 6"/><path d="M19 8v6M16 11h6"/>',
  userCheck: '<circle cx="10" cy="8" r="3.500"/><path d="M3.500 20c0-3.600 2.900-6 6.500-6s6.500 2.400 6.500 6"/><path d="m16.500 11.500 2 2 3.500-4"/>',
  users: '<circle cx="9" cy="8.500" r="3.200"/><path d="M3 19.500c0-3.200 2.700-5.200 6-5.200s6 2 6 5.200"/><path d="M16 5.500a3 3 0 0 1 0 6M18 14.500c2 .6 3.500 2.200 3.500 5"/>',
  copy: '<rect x="8.500" y="8.500" width="11" height="11" rx="2"/><path d="M5 15.500V6a1.500 1.500 0 0 1 1.500-1.500H15"/>',
  x: '<path d="M6 6l12 12M18 6 6 18"/>',
  back: '<path d="m14 5-7 7 7 7"/>',
  pencil: '<path d="M4 20l1-4L16.500 4.500a2 2 0 0 1 3 3L8 19z"/>',
  link: '<path d="M10 14a4 4 0 0 0 5.600 0l3-3a4 4 0 0 0-5.600-5.600l-1 1"/><path d="M14 10a4 4 0 0 0-5.600 0l-3 3a4 4 0 0 0 5.600 5.600l1-1"/>',
  hash: '<path d="M9 4 7 20M17 4l-2 18M4 9h16M3 15h16"/>'
};
const ic = (n, cls = '') => `<svg class="ic ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[n]}</svg>`;

if (!C || C.SUPABASE_URL.startsWith('BURAYA')) {
  app.innerHTML = '<div class="empty">js/config.js içine Supabase URL ve anon key yazılmamış.</div>';
  throw new Error('config eksik');
}
const sb = supabase.createClient(C.SUPABASE_URL, C.SUPABASE_ANON_KEY, {
  auth: { flowType: 'pkce', persistSession: true, detectSessionInUrl: true }
});

let me = null, profile = null, vip = null, curProf = null;
let onLeave = null; // sayfadan ayrılırken çalışacak temizlik
let viewTok = 0; // hızlı sekme değişiminde eski yüklemelerin yeni sayfaya karışmasını engeller

function toast(msg) {
  const t = document.createElement('div');
  t.className = 'toast'; t.textContent = msg;
  document.body.appendChild(t);
  requestAnimationFrame(() => requestAnimationFrame(() => t.classList.add('show')));
  setTimeout(() => { t.classList.remove('show'); setTimeout(() => t.remove(), 600); }, 2600);
}
function closeOv(o) { o.classList.add('out'); setTimeout(() => o.remove(), 320); }
function ago(iso) {
  const s = (Date.now() - new Date(iso)) / 1000;
  if (s < 60) return 'şimdi';
  if (s < 3600) return Math.floor(s / 60) + ' dk';
  if (s < 86400) return Math.floor(s / 3600) + ' sa';
  if (s < 604800) return Math.floor(s / 86400) + ' gün';
  return new Date(iso).toLocaleDateString('tr-TR', { day: 'numeric', month: 'short' });
}
function avatarHtml(p, big) {
  const initial = esc((p?.display_name || p?.username || '?').trim().charAt(0).toUpperCase());
  const inner = p?.avatar_url ? `<img src="${esc(p.avatar_url)}" alt="" referrerpolicy="no-referrer">` : initial;
  return `<div class="avatar${big ? ' big' : ''}">${inner}</div>`;
}

/* ---------- Giriş / profil ---------- */
async function loginGoogle() {
  const { error } = await sb.auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo: location.origin + location.pathname }
  });
  if (error) toast('Giriş hatası: ' + error.message);
}
async function loadProfile() {
  for (let i = 0; i < 3; i++) {
    const { data } = await sb.from('profiles').select('*').eq('id', me.id).maybeSingle();
    if (data) { profile = data; return; }
    await new Promise(r => setTimeout(r, 600)); // tetikleyici gecikirse bekle
  }
}
function renderAuth() {
  const box = $('#auth');
  if (!me) { box.innerHTML = '<button class="btn small" data-a="login">Google ile giriş</button>'; return; }
  const inner = profile?.avatar_url
    ? `<img src="${esc(profile.avatar_url)}" alt="" referrerpolicy="no-referrer">`
    : esc((profile?.display_name || '?').charAt(0).toUpperCase());
  box.innerHTML = `<button class="avatar" data-a="menu" aria-label="Menü">${inner}</button>`;
}
function closeMenu() {
  const m = $('.menu'); if (!m) return;
  m.classList.add('out'); setTimeout(() => m.remove(), 200);
}
function toggleMenu() {
  if ($('.menu')) return closeMenu();
  const m = document.createElement('div'); m.className = 'menu';
  m.innerHTML = `<a href="#/me">Profilim</a><button data-a="logout">Çıkış yap</button>`;
  document.body.appendChild(m);
}
function needLogin(msg) {
  app.innerHTML = `<div class="empty"><p>${esc(msg)}</p><button class="btn" data-a="login">Google ile giriş yap</button></div>`;
}

/* ---------- Yönlendirme ---------- */
function setTab(t) {
  document.querySelectorAll('#tabs a').forEach(a => a.classList.toggle('on', a.dataset.t === t));
}
const dec = x => { try { return decodeURIComponent(x); } catch (_) { return x; } };
function route() {
  viewTok++;
  if (onLeave) { try { onLeave(); } catch (_) {} onLeave = null; }
  const old = $('.menu'); if (old) old.remove();
  const parts = (location.hash.slice(1) || '/').split('/');
  const a = parts[1] || '', b = dec(parts[2] || '');
  document.body.classList.toggle('mapmode', a === 'map');
  document.body.classList.toggle('chatmode', a === 'dm' && !!b);
  if (a !== 'map') window.scrollTo(0, 0);
  if (a === 'new') { setTab('new'); return viewNew(); }
  if (a === 'map') { setTab('map'); return viewMap(); }
  if (a === 'explore') { setTab('explore'); return viewExplore(b); }
  if (a === 'dm') { setTab('dm'); return b ? viewChat(b) : viewDM(); }
  if (a === 'p') { setTab(''); return viewPost(b); }
  if (a === 'me') { setTab(''); return me ? viewProfile(profile?.username) : needLogin('Profilini görmek için giriş yap.'); }
  if (a === 'u') { setTab(''); return viewProfile(b); }
  setTab(''); return viewFeed();
}

/* ---------- Akış ---------- */
function postCard(p, i = 0) {
  const pr = p.profiles || {};
  const likes = p.likes || [];
  const nc = p.comments?.[0]?.count ?? 0;
  const liked = !!me && likes.some(l => l.user_id === me.id);
  const own = me && p.user_id === me.id;
  const place = (p.lat != null)
    ? `<a class="place" href="https://www.openstreetmap.org/?mlat=${p.lat}&mlon=${p.lng}#map=15/${p.lat}/${p.lng}" target="_blank" rel="noopener">${ic('pin')}${esc(p.place_name || 'Konum')}</a>` : '';
  return `<article class="card" style="animation-delay:${Math.min(i, 8) * 80}ms" data-id="${p.id}" data-owner="${p.user_id}" data-path="${esc(p.image_path)}">
    <div class="card-h">
      <a href="#/u/${encodeURIComponent(pr.username || '')}">${avatarHtml(pr)}</a>
      <div class="who"><a href="#/u/${encodeURIComponent(pr.username || '')}"><b>${esc(pr.display_name || pr.username)}</b></a><small>@${esc(pr.username)} · ${ago(p.created_at)}</small></div>
    </div>
    <div class="imgwrap"><img class="photo" src="${esc(p.image_url)}" alt="" loading="lazy" onload="this.classList.add('loaded')" onerror="this.classList.add('loaded')"></div>
    <div class="card-b">
      <div class="row acts">
        <button class="like${liked ? ' on' : ''}" data-a="like" data-n="${likes.length}">${ic(liked ? 'heartFill' : 'heart')}<span>${likes.length}</span></button>
        <button class="like act" data-a="comments" aria-label="Yorumlar">${ic('comment')}<span>${nc}</span></button>
        <button class="like act" data-a="share" aria-label="Paylaş">${ic('share')}</button>
        <div class="spacer"></div>
        ${own ? `<button class="del" data-a="del">${ic('trash')}Sil</button>` : ''}
      </div>
      ${place ? `<div class="row" style="margin-top:6px">${place}</div>` : ''}
      ${p.caption ? `<p class="caption">${fmtCaption(p.caption)}</p>` : ''}
    </div></article>`;
}
async function fetchPosts({ userId, before, tag, text } = {}) {
  const run = sel => {
    let q = sb.from('posts').select(sel + (tag ? ', post_tags!inner(tag)' : ''))
      .order('created_at', { ascending: false }).limit(PAGE);
    if (userId) q = q.eq('user_id', userId);
    if (tag) q = q.ilike('post_tags.tag', escLike(tag) + '%');
    if (text) q = q.ilike('caption', '%' + escLike(text) + '%');
    if (before) q = q.lt('created_at', before);
    return q;
  };
  let res = await run(POST_SEL);
  // SQL güncellemesi (migration_2.sql) henüz çalışmadıysa eski haliyle göster
  if (res.error && !tag && /relationship|comments/i.test(res.error.message)) res = await run(LEGACY_SEL);
  return res;
}
async function renderList(container, opts) {
  const tok = viewTok;
  let before = null;
  const more = document.createElement('div'); more.className = 'empty';
  async function load() {
    more.innerHTML = 'Yükleniyor…';
    const { data, error } = await fetchPosts({ ...opts, before });
    if (tok !== viewTok) return;
    if (error) { more.textContent = 'Yüklenemedi: ' + error.message; return; }
    if (!data.length && !before) { more.innerHTML = esc(opts?.emptyMsg || 'Henüz paylaşım yok. İlk fotoğrafı sen paylaş!'); return; }
    const batch = document.createElement('div');
    batch.innerHTML = data.map((p, i) => postCard(p, i)).join('');
    container.insertBefore(batch, more);
    if (data.length < PAGE) { more.remove(); return; }
    before = data[data.length - 1].created_at;
    more.innerHTML = '<button class="btn ghost" data-a="more">Daha fazla</button>';
  }
  container.appendChild(more);
  more._load = load;
  await load();
}
async function viewFeed() {
  app.innerHTML = '';
  await renderList(app, {});
}

/* ---------- Yeni paylaşım ---------- */
let draft = { file: null, lat: null, lng: null };

function compress(file, max = 1600) {
  return new Promise((res, rej) => {
    const img = new Image(), url = URL.createObjectURL(file);
    img.onload = () => {
      const r = Math.min(1, max / Math.max(img.width, img.height));
      const w = Math.round(img.width * r), h = Math.round(img.height * r);
      const c = document.createElement('canvas'); c.width = w; c.height = h;
      c.getContext('2d').drawImage(img, 0, 0, w, h);
      URL.revokeObjectURL(url);
      c.toBlob(b => b ? res(b) : rej(new Error('Fotoğraf işlenemedi')), 'image/jpeg', 0.82);
    };
    img.onerror = () => rej(new Error('Fotoğraf okunamadı'));
    img.src = url;
  });
}
function onFile(e) {
  const f = e.target.files[0]; if (!f) return;
  draft.file = f;
  const p = $('#prev'); p.src = URL.createObjectURL(f); p.style.display = 'block';
}
function viewNew() {
  if (!me) return needLogin('Paylaşmak için giriş yap.');
  draft = { file: null, lat: null, lng: null };
  app.innerHTML = `<div class="form">
    <div class="row"><button class="btn" data-a="pick-cam">${ic('camera')}Fotoğraf çek</button><button class="btn ghost" data-a="pick-gal">${ic('image')}Galeriden seç</button></div>
    <input type="file" id="f-cam" accept="image/*" capture="environment" hidden>
    <input type="file" id="f-gal" accept="image/*" hidden>
    <img class="preview" id="prev" alt="">
    <label>Açıklama</label>
    <textarea id="cap" maxlength="1000" placeholder="Bugün ne oldu? # yazarak etiket ekle"></textarea>
    <div class="tagsug" id="tagsug"></div>
    <div class="trend-h">${ic('hash')}Popüler etiketler</div>
    <div class="chips" id="trendchips"></div>
    <label>Konum</label>
    <div class="row"><button class="btn ghost small" data-a="loc">${ic('pin')}Konumumu ekle</button><span id="locst" class="place"></span></div>
    <input id="place" maxlength="80" placeholder="Yer adı (isteğe bağlı), örn. Uludağ patikası" style="margin-top:8px">
    <div class="err" id="err"></div>
    <button class="btn" id="send" data-a="send" style="width:100%;margin-top:6px">Paylaş</button>
  </div>`;
  $('#f-cam').addEventListener('change', onFile);
  $('#f-gal').addEventListener('change', onFile);
  initTagSuggest();
}
function getLoc() {
  const st = $('#locst');
  if (!navigator.geolocation) { st.textContent = 'Tarayıcı konum desteklemiyor'; return; }
  st.textContent = 'Konum alınıyor…';
  navigator.geolocation.getCurrentPosition(
    pos => { draft.lat = pos.coords.latitude; draft.lng = pos.coords.longitude; st.innerHTML = ic('check') + 'Konum eklendi'; },
    err => { st.textContent = 'Konum alınamadı: ' + err.message; },
    { enableHighAccuracy: true, timeout: 12000 }
  );
}
async function sendPost() {
  const err = $('#err'), btn = $('#send');
  if (!draft.file) { err.textContent = 'Önce bir fotoğraf çek ya da seç.'; return; }
  btn.disabled = true; btn.textContent = 'Yükleniyor…'; err.textContent = '';
  try {
    const blob = await compress(draft.file);
    const path = `${me.id}/${Date.now()}.jpg`;
    const up = await sb.storage.from('photos').upload(path, blob, { contentType: 'image/jpeg', cacheControl: '31536000' });
    if (up.error) throw up.error;
    const { data: { publicUrl } } = sb.storage.from('photos').getPublicUrl(path);
    const caption = $('#cap').value.trim();
    const ins = await sb.from('posts').insert({
      user_id: me.id, image_url: publicUrl, image_path: path, caption,
      lat: draft.lat, lng: draft.lng, place_name: $('#place').value.trim() || null
    }).select('id').single();
    if (ins.error) { await sb.storage.from('photos').remove([path]); throw ins.error; }
    const tags = extractTags(caption);
    if (tags.length) await sb.from('post_tags').insert(tags.map(tag => ({ post_id: ins.data.id, tag })));
    toast('Paylaşıldı'); location.hash = '#/';
  } catch (e) {
    err.textContent = 'Hata: ' + (e.message || e);
    btn.disabled = false; btn.textContent = 'Paylaş';
  }
}

/* ---------- Harita ---------- */
const PIN_SVG = '<svg viewBox="0 0 24 32" aria-hidden="true"><path d="M12 31S2 19.500 2 11.500a10 10 0 0 1 20 0C22 19.500 12 31 12 31z" fill="#3d8bff" stroke="#bfdcff" stroke-width="1.500"/><circle cx="12" cy="11.500" r="3.800" fill="#04101f"/></svg>';
async function viewMap() {
  const tok = viewTok;
  app.innerHTML = '<div id="map"></div>';
  document.documentElement.style.setProperty('--top-h', $('.top').offsetHeight + 'px');
  document.documentElement.style.setProperty('--tab-h', $('#tabs').offsetHeight + 'px');
  const map = L.map('map').setView([39, 35], 6);
  const ESRI = 'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/';
  L.tileLayer(ESRI + 'World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}', {
    maxZoom: 16, className: 'tiles-blue', attribution: 'Tiles &copy; Esri'
  }).addTo(map);
  L.tileLayer(ESRI + 'World_Dark_Gray_Reference/MapServer/tile/{z}/{y}/{x}', { maxZoom: 16, className: 'tiles-labels' }).addTo(map);
  setTimeout(() => map.invalidateSize(), 150);
  const { data, error } = await sb.from('posts')
    .select('id,image_url,place_name,lat,lng,profiles!posts_user_id_fkey(username)')
    .not('lat', 'is', null).order('created_at', { ascending: false }).limit(300);
  if (tok !== viewTok || !$('#map')) return;
  if (error) { toast('Harita verisi alınamadı'); return; }
  const icon = L.divIcon({ className: 'vpin', html: PIN_SVG, iconSize: [30, 40], iconAnchor: [15, 38], popupAnchor: [0, -34] });
  const pts = [];
  data.forEach((p, i) => {
    setTimeout(() => {
      if (tok !== viewTok) return;
      L.marker([p.lat, p.lng], { icon }).addTo(map).bindPopup(
        `<div class="pop"><img src="${esc(p.image_url)}" alt=""><b>${esc(p.place_name || 'Konum')}</b><br><small>@${esc(p.profiles?.username)}</small></div>`);
    }, Math.min(i, 15) * 70);
    pts.push([p.lat, p.lng]);
  });
  if (pts.length) map.fitBounds(pts, { padding: [40, 40], maxZoom: 13 });
}

/* ---------- Profil ---------- */
async function viewProfile(username) {
  const tok = viewTok;
  if (!username) { app.innerHTML = '<div class="empty">Kullanıcı bulunamadı.</div>'; return; }
  const { data: pr } = await sb.from('profiles').select('*').eq('username', username).maybeSingle();
  if (tok !== viewTok) return;
  if (!pr) { app.innerHTML = '<div class="empty">Kullanıcı bulunamadı.</div>'; return; }
  const own = me && pr.id === me.id;
  curProf = pr;
  app.innerHTML = `<div class="prof"><div class="avwrap">${avatarHtml(pr, true)}${own ? `<button class="avcam" data-a="avatar" aria-label="Fotoğrafı değiştir">${ic('camera')}</button>` : ''}</div><div class="pinfo">
      <h2>${esc(pr.display_name || pr.username)}</h2><div class="place">@${esc(pr.username)}</div>
      <p>${esc(pr.bio)}</p><div class="row pbtns" id="pbtns"></div>
    </div></div><div id="edit"></div><div id="plist"></div>`;
  renderProfileActions(pr);
  await renderList($('#plist'), { userId: pr.id });
}
function showEdit() {
  $('#edit').innerHTML = `<div class="card"><div class="card-b form">
    <label>Görünen ad</label><input id="e-name" maxlength="40" value="${esc(profile.display_name)}">
    <label>Kullanıcı adı</label><input id="e-user" maxlength="20" value="${esc(profile.username)}" autocapitalize="none">
    <label>Hakkında</label><textarea id="e-bio" maxlength="300">${esc(profile.bio)}</textarea>
    <div class="err" id="e-err"></div>
    <button class="btn" data-a="save-edit">Kaydet</button></div></div>`;
}
async function saveEdit() {
  const username = $('#e-user').value.trim().toLowerCase();
  if (!/^[a-z0-9_]{3,20}$/.test(username)) { $('#e-err').textContent = 'Kullanıcı adı: 3-20 karakter, küçük harf, rakam, _ (Türkçe karakter yok).'; return; }
  const { data, error } = await sb.from('profiles')
    .update({ display_name: $('#e-name').value.trim(), username, bio: $('#e-bio').value.trim() })
    .eq('id', me.id).select().single();
  if (error) { $('#e-err').textContent = error.code === '23505' ? 'Bu kullanıcı adı alınmış.' : error.message; return; }
  profile = data; toast('Kaydedildi'); renderAuth();
  const h = '#/u/' + encodeURIComponent(username);
  if (location.hash === h) route(); else location.hash = h;
}

/* ---------- Karşılama, sürpriz, onay penceresi ---------- */
function confetti(ms = 5000) {
  const cv = $('#confetti'), ctx = cv.getContext('2d');
  cv.width = innerWidth; cv.height = innerHeight;
  const cols = ['#3d8bff', '#7cc4ff', '#bfdcff', '#2563eb', '#38bdf8', '#ffffff'];
  const ps = Array.from({ length: 150 }, () => ({
    x: Math.random() * cv.width, y: -20 - Math.random() * cv.height * .5, r: 4 + Math.random() * 6,
    c: cols[Math.random() * cols.length | 0], vy: 1.6 + Math.random() * 3, vx: -1.2 + Math.random() * 2.4,
    rot: Math.random() * 6, vr: -.15 + Math.random() * .3
  }));
  const t0 = performance.now();
  (function f(t) {
    ctx.clearRect(0, 0, cv.width, cv.height);
    ps.forEach(p => {
      p.x += p.vx; p.y += p.vy; p.rot += p.vr;
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot);
      ctx.fillStyle = p.c; ctx.fillRect(-p.r / 2, -p.r / 2, p.r, p.r * 1.6); ctx.restore();
    });
    if (t - t0 < ms) requestAnimationFrame(f); else ctx.clearRect(0, 0, cv.width, cv.height);
  })(t0);
}
function modal(iconName, title, text, btn) {
  const o = document.createElement('div'); o.className = 'overlay';
  o.innerHTML = `<div class="modal"><div class="big">${ic(iconName)}</div><h2>${esc(title)}</h2><p>${esc(text)}</p><button class="btn" data-a="close-ov">${esc(btn)}</button></div>`;
  document.body.appendChild(o); confetti();
}
function confirmBox(title, text, okLabel) {
  return new Promise(res => {
    const o = document.createElement('div'); o.className = 'overlay';
    o.innerHTML = `<div class="modal"><h2>${esc(title)}</h2><p>${esc(text)}</p>
      <div class="row" style="justify-content:center"><button class="btn ghost" data-r="0">Vazgeç</button><button class="btn danger" data-r="1">${esc(okLabel)}</button></div></div>`;
    o.addEventListener('click', e => {
      const b = e.target.closest('[data-r]');
      if (!b && e.target !== o) return;
      closeOv(o); res(b ? b.dataset.r === '1' : false);
    });
    document.body.appendChild(o);
  });
}
async function checkVip() {
  const { data } = await sb.rpc('my_welcome');
  vip = data || null;
  if (!vip) return;
  let seen = false;
  try { seen = !!localStorage.getItem('welcomed_' + me.id); localStorage.setItem('welcomed_' + me.id, '1'); } catch (_) {}
  if (!seen) modal('cake', `İyi ki doğdun ${vip.name || ''}!`, vip.welcome || '', 'Hesabıma geç');
}
let logoTaps = [];
function logoTap() {
  const now = Date.now();
  logoTaps = logoTaps.filter(t => now - t < 4000); logoTaps.push(now);
  if (logoTaps.length >= 7 && vip?.secret) { logoTaps = []; modal('gift', 'Gizli sürpriz!', vip.secret, 'Kapat'); }
}

/* ---------- Tıklama işleyicisi ---------- */
document.addEventListener('click', async e => {
  const el = e.target.closest('[data-a]');
  if (!el) { if ($('.menu') && !e.target.closest('.menu')) closeMenu(); return; }
  const a = el.dataset.a;
  if (a === 'login') return loginGoogle();
  if (a === 'menu') return toggleMenu();
  if (a === 'logout') { closeMenu(); await sb.auth.signOut(); location.hash = '#/'; return; }
  if (a === 'more') return el.parentElement._load();
  if (a === 'pick-cam') return $('#f-cam').click();
  if (a === 'pick-gal') return $('#f-gal').click();
  if (a === 'loc') return getLoc();
  if (a === 'send') return sendPost();
  if (a === 'edit') return showEdit();
  if (a === 'save-edit') return saveEdit();
  if (a === 'close-ov') { closeOv(el.closest('.overlay')); return; }
  if (a === 'like') {
    if (!me) return toast('Beğenmek için giriş yap');
    const id = el.closest('.card').dataset.id, on = el.classList.contains('on');
    const n = +el.dataset.n + (on ? -1 : 1);
    const paint = (on2, n2) => {
      el.classList.toggle('on', on2); el.dataset.n = n2;
      el.innerHTML = ic(on2 ? 'heartFill' : 'heart') + `<span>${n2}</span>`;
      el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop');
    };
    paint(!on, n);
    const r = on ? await sb.from('likes').delete().eq('post_id', id).eq('user_id', me.id)
                 : await sb.from('likes').insert({ post_id: id, user_id: me.id });
    if (r.error) { paint(on, n + (on ? 1 : -1)); toast('Beğeni kaydedilemedi'); }
    return;
  }
  if (a === 'del') {
    const ok = await confirmBox('Paylaşımı sil', 'Bu paylaşım kalıcı olarak silinecek.', 'Sil');
    if (!ok) return;
    const card = el.closest('.card');
    const r = await sb.from('posts').delete().eq('id', card.dataset.id);
    if (r.error) return toast('Silinemedi: ' + r.error.message);
    card.style.height = card.offsetHeight + 'px'; void card.offsetHeight;
    card.classList.add('removing');
    setTimeout(() => card.remove(), 650);
    sb.storage.from('photos').remove([card.dataset.path]);
    toast('Silindi');
  }
});
$('#logo').addEventListener('click', logoTap);
window.addEventListener('hashchange', route);

/* ---------- Başlat ---------- */
async function init() {
  const { data: { session } } = await sb.auth.getSession();
  me = session?.user ?? null;
  if (location.search.includes('code=')) history.replaceState(null, '', location.pathname + location.hash);
  if (me) await loadProfile();
  renderAuth(); route();
  if (me) { checkVip(); onLogin(); } else onLogout();
  sb.auth.onAuthStateChange((ev, s) => {
    const u = s?.user ?? null;
    if ((u?.id || null) === (me?.id || null)) return;
    setTimeout(async () => { // callback içinde await sb çağrısı kilitlenmeye yol açabilir
      me = u; profile = null; vip = null;
      if (me) await loadProfile();
      renderAuth(); route();
      if (me) { checkVip(); onLogin(); } else onLogout();
    }, 0);
  });
}
