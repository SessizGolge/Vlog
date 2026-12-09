/* straylab vlog – app.js (bölüm 1/2: temel, giriş, akış) */
const C = window.VLOG_CONFIG;
const $ = (s, el = document) => el.querySelector(s);
const app = $('#app');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const TAGS = { doga: '🌲 Doğa', kombin: '👕 Kombin', gunluk: '☀️ Günlük', yemek: '🍜 Yemek', diger: '✨ Diğer' };
const PAGE = 12;

if (!C || C.SUPABASE_URL.startsWith('BURAYA')) {
  app.innerHTML = '<div class="empty">js/config.js içine Supabase URL ve anon key yazılmamış.</div>';
  throw new Error('config eksik');
}
const sb = supabase.createClient(C.SUPABASE_URL, C.SUPABASE_ANON_KEY, {
  auth: { flowType: 'pkce', persistSession: true, detectSessionInUrl: true }
});

let me = null, profile = null, vip = null;

function toast(msg) {
  const t = document.createElement('div');
  t.className = 'toast'; t.textContent = msg;
  document.body.appendChild(t);
  setTimeout(() => t.remove(), 2600);
}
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
  box.innerHTML = `<button class="avatar" style="border:0;padding:0" data-a="menu">${profile?.avatar_url ? `<img src="${esc(profile.avatar_url)}" alt="" referrerpolicy="no-referrer">` : esc((profile?.display_name || '?').charAt(0).toUpperCase())}</button>`;
}
function toggleMenu() {
  const old = $('.menu'); if (old) { old.remove(); return; }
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
function route() {
  const old = $('.menu'); if (old) old.remove();
  const parts = (location.hash.slice(1) || '/').split('/');
  const a = parts[1] || '', b = decodeURIComponent(parts[2] || '');
  document.body.classList.toggle('mapmode', a === 'map');
  if (a === 'new') { setTab('new'); return viewNew(); }
  if (a === 'map') { setTab('map'); return viewMap(); }
  if (a === 'me') { setTab('me'); return me ? viewProfile(profile?.username) : needLogin('Profilini görmek için giriş yap.'); }
  if (a === 'u') { setTab(profile && b === profile.username ? 'me' : ''); return viewProfile(b); }
  setTab(''); return viewFeed();
}

/* ---------- Akış ---------- */
function postCard(p) {
  const pr = p.profiles || {};
  const likes = p.likes || [];
  const liked = !!me && likes.some(l => l.user_id === me.id);
  const own = me && p.user_id === me.id;
  const place = (p.lat != null) ? `<a class="place" href="https://www.openstreetmap.org/?mlat=${p.lat}&mlon=${p.lng}#map=15/${p.lat}/${p.lng}" target="_blank" rel="noopener">📍 ${esc(p.place_name || 'Konum')}</a>` : '';
  return `<article class="card" data-id="${p.id}" data-path="${esc(p.image_path)}">
    <div class="card-h">
      <a href="#/u/${encodeURIComponent(pr.username || '')}">${avatarHtml(pr)}</a>
      <div class="who"><a href="#/u/${encodeURIComponent(pr.username || '')}"><b>${esc(pr.display_name || pr.username)}</b></a><small>@${esc(pr.username)} · ${ago(p.created_at)}</small></div>
      <div class="spacer"></div>${p.tag && TAGS[p.tag] ? `<span class="chip">${TAGS[p.tag]}</span>` : ''}
    </div>
    <img class="photo" src="${esc(p.image_url)}" alt="" loading="lazy">
    <div class="card-b">
      <div class="row">
        <button class="like${liked ? ' on' : ''}" data-a="like" data-n="${likes.length}">${liked ? '❤️' : '🤍'} ${likes.length}</button>
        ${place}<div class="spacer"></div>
        ${own ? '<button class="del" data-a="del">Sil</button>' : ''}
      </div>
      ${p.caption ? `<p class="caption">${esc(p.caption)}</p>` : ''}
    </div></article>`;
}
async function fetchPosts({ userId, before } = {}) {
  let q = sb.from('posts')
    .select('*, profiles!posts_user_id_fkey(username,display_name,avatar_url), likes(user_id)')
    .order('created_at', { ascending: false }).limit(PAGE);
  if (userId) q = q.eq('user_id', userId);
  if (before) q = q.lt('created_at', before);
  return q;
}
async function renderList(container, opts) {
  let before = null, done = false;
  const more = document.createElement('div'); more.className = 'empty';
  async function load() {
    const { data, error } = await fetchPosts({ ...opts, before });
    if (error) { more.textContent = 'Yüklenemedi: ' + error.message; return; }
    if (!data.length && !before) { more.innerHTML = 'Henüz paylaşım yok. İlk fotoğrafı sen paylaş! 📸'; return; }
    container.insertBefore(Object.assign(document.createElement('div'), { innerHTML: data.map(postCard).join('') }), more);
    if (data.length < PAGE) { done = true; more.remove(); return; }
    before = data[data.length - 1].created_at;
    more.innerHTML = '<button class="btn ghost" data-a="more">Daha fazla</button>';
  }
  container.appendChild(more);
  more._load = load; container._more = more;
  more.textContent = 'Yükleniyor…';
  await load();
}
async function viewFeed() {
  app.innerHTML = '';
  await renderList(app, {});
}

/* ---------- Yeni paylaşım ---------- */
let draft = { file: null, tag: 'gunluk', lat: null, lng: null };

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
  draft = { file: null, tag: 'gunluk', lat: null, lng: null };
  app.innerHTML = `<div class="form">
    <div class="row"><button class="btn" data-a="pick-cam">📸 Fotoğraf çek</button><button class="btn ghost" data-a="pick-gal">🖼️ Galeriden seç</button></div>
    <input type="file" id="f-cam" accept="image/*" capture="environment" hidden>
    <input type="file" id="f-gal" accept="image/*" hidden>
    <img class="preview" id="prev" alt="">
    <label>Not</label><textarea id="cap" maxlength="1000" placeholder="Bugün ne oldu?"></textarea>
    <label>Etiket</label>
    <div class="chips" id="tags">${Object.entries(TAGS).map(([k, v]) => `<button data-a="tag" data-v="${k}" class="${k === draft.tag ? 'on' : ''}">${v}</button>`).join('')}</div>
    <label>Konum</label>
    <div class="row"><button class="btn ghost small" data-a="loc">📍 Konumumu ekle</button><span id="locst" class="place"></span></div>
    <input id="place" maxlength="80" placeholder="Yer adı (isteğe bağlı), örn. Uludağ patikası" style="margin-top:8px">
    <div class="err" id="err"></div>
    <button class="btn" id="send" data-a="send" style="width:100%;margin-top:6px">Paylaş</button>
  </div>`;
  $('#f-cam').addEventListener('change', onFile);
  $('#f-gal').addEventListener('change', onFile);
}
function getLoc() {
  const st = $('#locst');
  if (!navigator.geolocation) { st.textContent = 'Tarayıcı konum desteklemiyor'; return; }
  st.textContent = 'Konum alınıyor…';
  navigator.geolocation.getCurrentPosition(
    pos => { draft.lat = pos.coords.latitude; draft.lng = pos.coords.longitude; st.textContent = '✅ Konum eklendi'; },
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
    const ins = await sb.from('posts').insert({
      user_id: me.id, image_url: publicUrl, image_path: path,
      caption: $('#cap').value.trim(), tag: draft.tag,
      lat: draft.lat, lng: draft.lng, place_name: $('#place').value.trim() || null
    });
    if (ins.error) { await sb.storage.from('photos').remove([path]); throw ins.error; }
    toast('Paylaşıldı 🎉'); location.hash = '#/';
  } catch (e) {
    err.textContent = 'Hata: ' + (e.message || e);
    btn.disabled = false; btn.textContent = 'Paylaş';
  }
}

/* ---------- Harita ---------- */
async function viewMap() {
  app.innerHTML = '<div id="map"></div>';
  document.documentElement.style.setProperty('--top-h', $('.top').offsetHeight + 'px');
  document.documentElement.style.setProperty('--tab-h', $('#tabs').offsetHeight + 'px');
  const map = L.map('map').setView([39, 35], 6);
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© OpenStreetMap' }).addTo(map);
  setTimeout(() => map.invalidateSize(), 150);
  const { data, error } = await sb.from('posts')
    .select('id,image_url,place_name,lat,lng,profiles!posts_user_id_fkey(username)')
    .not('lat', 'is', null).order('created_at', { ascending: false }).limit(300);
  if (!$('#map')) return;
  if (error) { toast('Harita verisi alınamadı'); return; }
  const pts = [];
  data.forEach(p => {
    L.marker([p.lat, p.lng]).addTo(map).bindPopup(
      `<div class="pop"><img src="${esc(p.image_url)}" alt=""><b>${esc(p.place_name || 'Konum')}</b><br><small>@${esc(p.profiles?.username)}</small></div>`);
    pts.push([p.lat, p.lng]);
  });
  if (pts.length) map.fitBounds(pts, { padding: [30, 30], maxZoom: 13 });
}

/* ---------- Profil ---------- */
async function viewProfile(username) {
  if (!username) { app.innerHTML = '<div class="empty">Kullanıcı bulunamadı.</div>'; return; }
  const { data: pr } = await sb.from('profiles').select('*').eq('username', username).maybeSingle();
  if (!pr) { app.innerHTML = '<div class="empty">Kullanıcı bulunamadı.</div>'; return; }
  const own = me && pr.id === me.id;
  app.innerHTML = `<div class="prof">${avatarHtml(pr, true)}<div>
      <h2>${esc(pr.display_name || pr.username)}</h2><div class="place">@${esc(pr.username)}</div>
      <p>${esc(pr.bio)}</p>${own ? '<button class="btn ghost small" data-a="edit">Profili düzenle</button>' : ''}
    </div></div><div id="edit"></div><div id="plist"></div>`;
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

/* ---------- Karşılama + sürpriz ---------- */
function confetti(ms = 4500) {
  const cv = $('#confetti'), ctx = cv.getContext('2d');
  cv.width = innerWidth; cv.height = innerHeight;
  const cols = ['#e8a34a', '#2f6b4f', '#e0457b', '#4aa3e8', '#f2d64b'];
  const ps = Array.from({ length: 160 }, () => ({
    x: Math.random() * cv.width, y: -20 - Math.random() * cv.height * .5, r: 4 + Math.random() * 6,
    c: cols[Math.random() * cols.length | 0], vy: 2 + Math.random() * 4, vx: -1.5 + Math.random() * 3,
    rot: Math.random() * 6, vr: -.2 + Math.random() * .4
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
function modal(emoji, title, text, btn) {
  const o = document.createElement('div'); o.className = 'overlay';
  o.innerHTML = `<div class="modal"><div class="big">${emoji}</div><h2>${esc(title)}</h2><p>${esc(text)}</p><button class="btn" data-a="close-ov">${esc(btn)}</button></div>`;
  document.body.appendChild(o); confetti();
}
async function checkVip() {
  const { data } = await sb.rpc('my_welcome');
  vip = data || null;
  if (!vip) return;
  let seen = false;
  try { seen = !!localStorage.getItem('welcomed_' + me.id); localStorage.setItem('welcomed_' + me.id, '1'); } catch (_) {}
  if (!seen) modal('🎂', `İyi ki doğdun ${vip.name || ''}!`, vip.welcome || '', 'Hesabıma geç 🎉');
}
let logoTaps = [];
function logoTap() {
  const now = Date.now();
  logoTaps = logoTaps.filter(t => now - t < 4000); logoTaps.push(now);
  if (logoTaps.length >= 7 && vip?.secret) { logoTaps = []; modal('🎁', 'Gizli sürpriz!', vip.secret, 'Kapat'); }
}

/* ---------- Tıklama işleyicisi ---------- */
document.addEventListener('click', async e => {
  const el = e.target.closest('[data-a]');
  if (!el) { const m = $('.menu'); if (m && !e.target.closest('.menu')) m.remove(); return; }
  const a = el.dataset.a;
  if (a === 'login') return loginGoogle();
  if (a === 'menu') return toggleMenu();
  if (a === 'logout') { await sb.auth.signOut(); location.hash = '#/'; return; }
  if (a === 'more') return el.parentElement._load();
  if (a === 'pick-cam') return $('#f-cam').click();
  if (a === 'pick-gal') return $('#f-gal').click();
  if (a === 'tag') { draft.tag = el.dataset.v; document.querySelectorAll('#tags button').forEach(b => b.classList.toggle('on', b === el)); return; }
  if (a === 'loc') return getLoc();
  if (a === 'send') return sendPost();
  if (a === 'edit') return showEdit();
  if (a === 'save-edit') return saveEdit();
  if (a === 'close-ov') { el.closest('.overlay').remove(); return; }
  if (a === 'like') {
    if (!me) return toast('Beğenmek için giriş yap');
    const id = el.closest('.card').dataset.id, on = el.classList.contains('on');
    let n = +el.dataset.n + (on ? -1 : 1);
    const paint = (on2, n2) => { el.classList.toggle('on', on2); el.dataset.n = n2; el.textContent = `${on2 ? '❤️' : '🤍'} ${n2}`; };
    paint(!on, n);
    const r = on ? await sb.from('likes').delete().eq('post_id', id).eq('user_id', me.id)
                 : await sb.from('likes').insert({ post_id: id, user_id: me.id });
    if (r.error) { paint(on, n + (on ? 1 : -1)); toast('Beğeni kaydedilemedi'); }
    return;
  }
  if (a === 'del') {
    if (!confirm('Bu paylaşımı silmek istiyor musun?')) return;
    const card = el.closest('.card');
    const r = await sb.from('posts').delete().eq('id', card.dataset.id);
    if (r.error) return toast('Silinemedi: ' + r.error.message);
    await sb.storage.from('photos').remove([card.dataset.path]);
    card.remove(); toast('Silindi');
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
  if (me) checkVip();
  sb.auth.onAuthStateChange((ev, s) => {
    const u = s?.user ?? null;
    if ((u?.id || null) === (me?.id || null)) return;
    setTimeout(async () => { // callback içinde await sb çağrısı kilitlenmeye yol açabilir
      me = u; profile = null; vip = null;
      if (me) await loadProfile();
      renderAuth(); route();
      if (me) checkVip();
    }, 0);
  });
}
init();
