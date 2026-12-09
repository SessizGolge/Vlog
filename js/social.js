/* slog – social.js: etiketler (#), keşfet, yorumlar, paylaşım, tek gönderi */

/* ---------- Etiket yardımcıları ---------- */
const TAG_RE = /(^|[^\p{L}\p{N}_&])#([\p{L}\p{N}_]{1,40})/gu;
const normTag = t => String(t).toLocaleLowerCase('tr');
function extractTags(text) {
  const out = new Set();
  for (const m of String(text || '').matchAll(TAG_RE)) out.add(normTag(m[2]));
  return [...out].slice(0, 15);
}
function fmtCaption(text) {
  return esc(text).replace(TAG_RE, (m, pre, tag) =>
    `${pre}<a class="htag" href="#/explore/${encodeURIComponent('#' + normTag(tag))}">#${tag}</a>`);
}
async function copyText(t) {
  try { await navigator.clipboard.writeText(t); return true; } catch (_) {}
  try {
    const ta = document.createElement('textarea');
    ta.value = t; ta.style.cssText = 'position:fixed;opacity:0;top:0';
    document.body.appendChild(ta); ta.select();
    const ok = document.execCommand('copy'); ta.remove(); return ok;
  } catch (_) { return false; }
}
const baseUrl = () => location.origin + location.pathname;
const postUrl = id => baseUrl() + '#/p/' + id;
const profileUrl = u => baseUrl() + '#/u/' + encodeURIComponent(u);
const encU = u => encodeURIComponent(u || '');

async function tagSearch(prefix, limit = 8) {
  let q = sb.from('tag_counts').select('tag,n').order('n', { ascending: false }).limit(limit);
  if (prefix) q = q.ilike('tag', escLike(prefix) + '%');
  const { data } = await q;
  return data || [];
}
const tagChip = (t, n) => `<button type="button" class="tagchip" data-a="pick-tag" data-t="${esc(t)}">#${esc(t)}${n != null ? `<small>${n}</small>` : ''}</button>`;
const tagLink = (t, n) => `<a class="tagchip" href="#/explore/${encodeURIComponent('#' + t)}">#${esc(t)}${n != null ? `<small>${n}</small>` : ''}</a>`;
const userRow = p => `<a class="urow" href="#/u/${encU(p.username)}">${avatarHtml(p)}<div class="who"><b>${esc(p.display_name || p.username)}</b><small>@${esc(p.username)}</small></div></a>`;

/* ---------- Açıklamada # yazınca etiket önerisi ---------- */
async function initTagSuggest() {
  const ta = $('#cap'), box = $('#tagsug'), trend = $('#trendchips');
  if (!ta) return;
  let seq = 0, tmr = 0;
  const current = () => {
    const pos = ta.selectionStart ?? ta.value.length;
    const m = ta.value.slice(0, pos).match(/(^|[^\p{L}\p{N}_&])#([\p{L}\p{N}_]*)$/u);
    return m ? { q: m[2], at: pos - m[2].length - 1, pos } : null;
  };
  async function update() {
    const c = current();
    if (!c) { box.classList.remove('show'); box.innerHTML = ''; ta._sug = null; return; }
    ta._sug = c;
    const my = ++seq, q = normTag(c.q);
    const rows = await tagSearch(q, 8);
    if (my !== seq || !$('#tagsug')) return;
    let html = '';
    if (q && !rows.some(r => r.tag === q)) html += `<button type="button" class="tagchip new" data-a="pick-tag" data-t="${esc(q)}">#${esc(q)}<small>yeni</small></button>`;
    html += rows.map(r => tagChip(r.tag, r.n)).join('');
    box.innerHTML = html; box.classList.toggle('show', !!html);
  }
  ta.addEventListener('input', () => { clearTimeout(tmr); tmr = setTimeout(update, 180); });
  ta.addEventListener('click', update);
  ta.addEventListener('keyup', e => { if (e.key && e.key.startsWith('Arrow')) update(); });
  const rows = await tagSearch('', 10);
  if (!$('#trendchips')) return;
  trend.innerHTML = rows.length ? rows.map(r => tagChip(r.tag, r.n)).join('')
    : '<span class="muted">Henüz etiket yok. İlk etiketi sen oluştur: açıklamaya #deneme yaz.</span>';
}
function insertTag(tag) {
  const ta = $('#cap'); if (!ta) return;
  const s = ta._sug, v = ta.value;
  const at = s ? s.at : (ta.selectionStart ?? v.length);
  const end = s ? s.pos : at;
  const before = v.slice(0, at), after = v.slice(end);
  const lead = (!s && before && !/\s$/.test(before)) ? ' ' : '';
  const ins = lead + '#' + tag + ' ';
  ta.value = (before + ins + after).slice(0, 1000);
  const pos = before.length + ins.length;
  ta.focus(); try { ta.setSelectionRange(pos, pos); } catch (_) {}
  ta._sug = null;
  const box = $('#tagsug'); if (box) { box.classList.remove('show'); box.innerHTML = ''; }
}

/* ---------- Keşfet ---------- */
let searchTimer = 0;
async function viewExplore(q0 = '') {
  const tok = viewTok;
  app.innerHTML = `<div class="explore">
    <form class="searchbar" id="sform" autocomplete="off">${ic('search')}<input id="sq" type="search" placeholder="Ara: #etiket, @kişi ya da kelime" value="${esc(q0)}" enterkeyhint="search" autocapitalize="none" autocorrect="off"><button type="button" class="sclear" data-a="sclear" aria-label="Temizle"${q0 ? '' : ' hidden'}>${ic('x')}</button></form>
    <div id="trend"></div><div id="sres"></div></div>`;
  const inp = $('#sq');
  const go = () => { clearTimeout(searchTimer); runSearch(inp.value.trim()); };
  inp.addEventListener('input', () => { $('.sclear').hidden = !inp.value; clearTimeout(searchTimer); searchTimer = setTimeout(go, 380); });
  $('#sform').addEventListener('submit', e => { e.preventDefault(); inp.blur(); go(); });
  loadTrend(tok);
  if (q0) runSearch(q0); else $('#sres').innerHTML = '<div class="empty">Etiket, kişi ya da kelime ara.</div>';
}
async function loadTrend(tok) {
  const rows = await tagSearch('', 15);
  if (tok !== viewTok || !$('#trend')) return;
  $('#trend').innerHTML = rows.length
    ? `<div class="trend-h">${ic('hash')}Popüler etiketler</div><div class="chips">${rows.map(r => tagLink(r.tag, r.n)).join('')}</div>` : '';
}
async function runSearch(q) {
  const tok = viewTok, box = $('#sres'); if (!box) return;
  history.replaceState(null, '', '#/explore' + (q ? '/' + encodeURIComponent(q) : ''));
  if (!q) { box.innerHTML = '<div class="empty">Etiket, kişi ya da kelime ara.</div>'; return; }
  box.innerHTML = '<div class="empty">Aranıyor…</div>';
  if (q.startsWith('#')) {
    const t = normTag(q.slice(1).trim());
    if (!t) { box.innerHTML = '<div class="empty">Bir etiket yaz, örn. #doga</div>'; return; }
    const rows = await tagSearch(t, 10);
    if (tok !== viewTok || !$('#sres')) return;
    const h = rows.length ? `<div class="trend-h">${ic('hash')}Etiketler</div><div class="chips">${rows.map(r => tagLink(r.tag, r.n)).join('')}</div>` : '';
    box.innerHTML = h + '<div id="sposts"></div>';
    await renderList($('#sposts'), { tag: t, emptyMsg: 'Bu etikette henüz paylaşım yok.' });
    return;
  }
  const clean = (q.startsWith('@') ? q.slice(1) : q).replace(/[,()"\\]/g, ' ').trim();
  if (!clean) { box.innerHTML = '<div class="empty">Aramak için bir şeyler yaz.</div>'; return; }
  const like = '%' + escLike(clean) + '%';
  const [pr, tg] = await Promise.all([
    sb.from('profiles').select('username,display_name,avatar_url').or(`username.ilike.${like},display_name.ilike.${like}`).limit(6),
    q.startsWith('@') ? Promise.resolve({ data: [] }) : sb.from('tag_counts').select('tag,n').ilike('tag', like).order('n', { ascending: false }).limit(6)
  ]);
  if (tok !== viewTok || !$('#sres')) return;
  const users = pr.data || [], tags = tg.data || [];
  let h = '';
  if (users.length) h += `<div class="trend-h">${ic('users')}Kişiler</div><div class="ulist">${users.map(userRow).join('')}</div>`;
  if (tags.length) h += `<div class="trend-h">${ic('hash')}Etiketler</div><div class="chips">${tags.map(r => tagLink(r.tag, r.n)).join('')}</div>`;
  if (q.startsWith('@')) { box.innerHTML = h || '<div class="empty">Kimse bulunamadı.</div>'; return; }
  box.innerHTML = h + `<div class="trend-h">${ic('image')}Paylaşımlar</div><div id="sposts"></div>`;
  await renderList($('#sposts'), { text: clean, emptyMsg: 'Bu aramayla eşleşen paylaşım yok.' });
}

/* ---------- Alttan açılan pencere (yorum / paylaş) ---------- */
function sheet(title, inner, cls = '') {
  const o = document.createElement('div'); o.className = 'overlay sheetov';
  o.innerHTML = `<div class="sheet ${cls}"><div class="sheet-h"><b>${esc(title)}</b><button class="xbtn" data-a="sheet-close" aria-label="Kapat">${ic('x')}</button></div><div class="sheet-b">${inner}</div></div>`;
  o.addEventListener('click', e => { if (e.target === o) closeOv(o); });
  document.body.appendChild(o);
  return o;
}
window.addEventListener('hashchange', () => document.querySelectorAll('.sheetov').forEach(o => o.remove()));

/* ---------- Yorumlar ---------- */
const CMT_SEL = 'id,body,created_at,user_id,profiles!comments_user_id_fkey(username,display_name,avatar_url)';
function commentEl(c, ownerId) {
  const pr = c.profiles || {};
  const el = document.createElement('div'); el.className = 'cm'; el.dataset.id = c.id;
  const canDel = me && (c.user_id === me.id || ownerId === me.id);
  el.innerHTML = `<a href="#/u/${encU(pr.username)}">${avatarHtml(pr)}</a>
    <div class="cm-b"><div><a class="cm-n" href="#/u/${encU(pr.username)}"><b>${esc(pr.display_name || pr.username)}</b></a> <small>${ago(c.created_at)}</small></div><p>${fmtCaption(c.body)}</p></div>
    ${canDel ? `<button class="del" data-a="cdel" aria-label="Sil">${ic('trash')}</button>` : ''}`;
  return el;
}
function bumpCommentCount(postId, d) {
  document.querySelectorAll(`.card[data-id="${postId}"] [data-a="comments"] span`)
    .forEach(s => { s.textContent = Math.max(0, (+s.textContent || 0) + d); });
}
async function openComments(postId, ownerId) {
  const o = sheet('Yorumlar', `<div class="clist" id="clist"><div class="empty">Yükleniyor…</div></div>
    ${me ? `<form class="cform" id="cform" autocomplete="off"><input id="cin" maxlength="500" placeholder="Yorum yaz…" enterkeyhint="send"><button class="btn small" type="submit" aria-label="Gönder">${ic('send')}</button></form>`
         : `<div class="cform"><button class="btn small" data-a="login">Yorum yapmak için giriş yap</button></div>`}`, 'tall');
  o.dataset.post = postId;
  const list = $('#clist', o);
  const { data, error } = await sb.from('comments').select(CMT_SEL).eq('post_id', postId).order('created_at', { ascending: true }).limit(300);
  if (error) { list.innerHTML = `<div class="empty">Yorumlar yüklenemedi.</div>`; return; }
  list.innerHTML = data.length ? '' : '<div class="empty">İlk yorumu sen yaz.</div>';
  data.forEach(c => list.appendChild(commentEl(c, ownerId)));
  list.scrollTop = list.scrollHeight;
  const form = $('#cform', o);
  if (form && form.tagName === 'FORM') form.addEventListener('submit', async e => {
    e.preventDefault();
    const inp = $('#cin', o), body = inp.value.trim(); if (!body) return;
    inp.disabled = true;
    const r = await sb.from('comments').insert({ post_id: postId, user_id: me.id, body }).select(CMT_SEL).single();
    inp.disabled = false;
    if (r.error) return toast('Yorum gönderilemedi');
    inp.value = '';
    if (list.querySelector('.empty')) list.innerHTML = '';
    list.appendChild(commentEl(r.data, ownerId)); list.scrollTop = list.scrollHeight;
    bumpCommentCount(postId, 1); inp.focus();
  });
}

/* ---------- Paylaş ---------- */
async function openShare(postId, thumb) {
  const url = postUrl(postId), native = !!navigator.share;
  const o = sheet('Paylaş', `<div class="sharepost">${thumb ? `<img src="${esc(thumb)}" alt="">` : ''}<input readonly value="${esc(url)}" aria-label="Gönderi bağlantısı"></div>
    <div class="row sharebtns"><button class="btn" data-a="copy-url" data-u="${esc(url)}">${ic('copy')}Linki kopyala</button>${native ? `<button class="btn ghost" data-a="native-share" data-u="${esc(url)}">${ic('share')}Diğer uygulamalar</button>` : ''}</div>
    <div class="trend-h">${ic('send')}Arkadaşlarına gönder</div><div id="sfriends" class="ulist"><div class="empty">Yükleniyor…</div></div>`);
  const box = $('#sfriends', o);
  if (!me) { box.innerHTML = '<div class="muted pad">Arkadaşına göndermek için giriş yap.</div>'; return; }
  const fr = await getFriends();
  if (!box.isConnected) return;
  box.innerHTML = fr.length
    ? fr.map(({ p }) => `<div class="urow">${avatarHtml(p)}<div class="who"><b>${esc(p.display_name || p.username)}</b><small>@${esc(p.username)}</small></div><div class="spacer"></div><button class="btn small" data-a="send-post" data-id="${p.id}" data-post="${postId}">Gönder</button></div>`).join('')
    : '<div class="muted pad">Henüz arkadaşın yok. Profillerden arkadaş ekleyebilirsin.</div>';
}

/* ---------- Tek gönderi sayfası (#/p/<id>) ---------- */
async function viewPost(id) {
  const tok = viewTok;
  app.innerHTML = '<div class="empty">Yükleniyor…</div>';
  let r = await sb.from('posts').select(POST_SEL).eq('id', id).maybeSingle();
  if (r.error && /relationship|comments/i.test(r.error.message)) r = await sb.from('posts').select(LEGACY_SEL).eq('id', id).maybeSingle();
  if (tok !== viewTok) return;
  if (!r.data) { app.innerHTML = '<div class="empty">Bu gönderi bulunamadı ya da silinmiş.</div>'; return; }
  app.innerHTML = `<a class="backlink" href="#/">${ic('back')}Akış</a>` + postCard(r.data, 0);
}

/* ---------- Tıklamalar ---------- */
document.addEventListener('click', async e => {
  const el = e.target.closest('[data-a]'); if (!el) return;
  const a = el.dataset.a;
  if (a === 'comments') { const c = el.closest('.card'); return openComments(c.dataset.id, c.dataset.owner); }
  if (a === 'share') { const c = el.closest('.card'); return openShare(c.dataset.id, c.querySelector('img.photo')?.src); }
  if (a === 'sheet-close') return closeOv(el.closest('.overlay'));
  if (a === 'pick-tag') return insertTag(el.dataset.t);
  if (a === 'copy-url') { toast((await copyText(el.dataset.u)) ? 'Link kopyalandı' : 'Kopyalanamadı'); return; }
  if (a === 'native-share') { try { await navigator.share({ url: el.dataset.u, title: 'Slog' }); } catch (_) {} return; }
  if (a === 'sclear') { const i = $('#sq'); i.value = ''; el.hidden = true; runSearch(''); i.focus(); return; }
  if (a === 'cdel') {
    const cm = el.closest('.cm'), postId = el.closest('.overlay').dataset.post;
    const r = await sb.from('comments').delete().eq('id', cm.dataset.id);
    if (r.error) return toast('Yorum silinemedi');
    cm.classList.add('gone'); setTimeout(() => cm.remove(), 350);
    bumpCommentCount(postId, -1); return;
  }
  if (a === 'send-post') {
    if (!me) return toast('Giriş yapmalısın');
    el.disabled = true;
    const r = await sb.from('messages').insert({ sender: me.id, receiver: el.dataset.id, is_post: true, post_id: el.dataset.post, body: '' });
    if (r.error) { el.disabled = false; return toast('Gönderilemedi'); }
    el.innerHTML = ic('check') + 'Gönderildi'; el.classList.add('ghost');
  }
});
