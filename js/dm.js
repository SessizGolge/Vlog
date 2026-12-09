/* slog – dm.js: arkadaşlık, mesajlaşma, profil eylemleri, profil fotoğrafı */

/* ---------- Arkadaşlık verisi ---------- */
async function getFriendships() {
  if (!me) return [];
  const { data } = await sb.from('friendships').select('id,requester,addressee,status,created_at');
  return data || [];
}
async function profilesByIds(ids) {
  if (!ids.length) return {};
  const { data } = await sb.from('profiles').select('id,username,display_name,avatar_url').in('id', ids);
  return Object.fromEntries((data || []).map(p => [p.id, p]));
}
async function getFriends() {
  const fs = (await getFriendships()).filter(f => f.status === 'accepted');
  const peerOf = f => (f.requester === me.id ? f.addressee : f.requester);
  const pm = await profilesByIds(fs.map(peerOf));
  return fs.map(f => ({ fid: f.id, p: pm[peerOf(f)] })).filter(x => x.p);
}
async function friendState(otherId) {
  if (!me || me.id === otherId) return { st: 'none' };
  const { data } = await sb.from('friendships').select('id,requester,addressee,status')
    .or(`and(requester.eq.${me.id},addressee.eq.${otherId}),and(requester.eq.${otherId},addressee.eq.${me.id})`).maybeSingle();
  if (!data) return { st: 'none' };
  if (data.status === 'accepted') return { st: 'friends', fid: data.id };
  return data.requester === me.id ? { st: 'sent', fid: data.id } : { st: 'incoming', fid: data.id };
}

/* ---------- Profil üstündeki butonlar ---------- */
async function renderProfileActions(pr) {
  const box = $('#pbtns'); if (!box) return;
  const own = me && pr.id === me.id;
  const url = esc(profileUrl(pr.username));
  const tail = `<button class="btn ghost small" data-a="copy-url" data-u="${url}">${ic('link')}Linki kopyala</button>`
    + (navigator.share ? `<button class="btn ghost small" data-a="native-share" data-u="${url}">${ic('share')}Paylaş</button>` : '');
  let main = '';
  if (own) {
    main = `<button class="btn ghost small" data-a="edit">${ic('pencil')}Profili düzenle</button>`;
  } else if (!me) {
    main = `<button class="btn small" data-a="login">Arkadaş eklemek için giriş yap</button>`;
  } else {
    const s = await friendState(pr.id);
    if (!$('#pbtns')) return;
    if (s.st === 'none') main = `<button class="btn small" data-a="fr-add" data-id="${pr.id}">${ic('userPlus')}Arkadaş ekle</button>`;
    else if (s.st === 'sent') main = `<button class="btn ghost small" data-a="fr-cancel" data-fid="${s.fid}">${ic('check')}İstek gönderildi · geri al</button>`;
    else if (s.st === 'incoming') main = `<button class="btn small" data-a="fr-accept" data-fid="${s.fid}">${ic('userCheck')}Kabul et</button><button class="btn ghost small" data-a="fr-decline" data-fid="${s.fid}">Reddet</button>`;
    else main = `<a class="btn small" href="#/dm/${encU(pr.username)}">${ic('chat')}Mesaj</a><button class="btn ghost small" data-a="fr-remove" data-fid="${s.fid}" data-n="${esc(pr.display_name || pr.username)}">${ic('userCheck')}Arkadaşsınız</button>`;
  }
  box.innerHTML = main + tail;
}
async function friendDone(msg) {
  if (msg) toast(msg);
  refreshBadge();
  if ($('#pbtns') && curProf) renderProfileActions(curProf);
  else if ($('#dm-list')) route();
}

/* ---------- Rozet (okunmamış mesaj + bekleyen istek) ---------- */
async function refreshBadge() {
  const b = $('#dm-badge'); if (!b) return;
  if (!me) { b.hidden = true; return; }
  const [m, f] = await Promise.all([
    sb.from('messages').select('id', { count: 'exact', head: true }).eq('receiver', me.id).is('read_at', null),
    sb.from('friendships').select('id', { count: 'exact', head: true }).eq('addressee', me.id).eq('status', 'pending')
  ]);
  const n = (m.count || 0) + (f.count || 0);
  b.textContent = n > 9 ? '9+' : String(n); b.hidden = !n;
}

/* ---------- Canlı güncelleme ---------- */
let rt = null, badgeTimer = 0, chat = null;
function onLogin() {
  onLogout(true);
  refreshBadge();
  badgeTimer = setInterval(refreshBadge, 60000);
  try {
    rt = sb.channel('slog-' + me.id)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages', filter: `receiver=eq.${me.id}` }, p => incomingMessage(p.new))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'friendships', filter: `addressee=eq.${me.id}` }, p => {
        refreshBadge(); if (p.eventType === 'INSERT') toast('Yeni arkadaşlık isteği'); if ($('#dm-list')) route();
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'friendships', filter: `requester=eq.${me.id}` }, () => {
        refreshBadge(); if ($('#dm-list')) route();
      })
      .subscribe();
  } catch (_) {}
}
function onLogout(keep) {
  if (rt) { try { sb.removeChannel(rt); } catch (_) {} rt = null; }
  clearInterval(badgeTimer);
  if (!keep) refreshBadge();
}
async function incomingMessage(m) {
  if (chat && chat.peer.id === m.sender) return chat.fetchNew();
  refreshBadge();
  const pm = await profilesByIds([m.sender]);
  const n = pm[m.sender]?.display_name || pm[m.sender]?.username || 'Biri';
  toast(`${n}: ${m.is_post ? 'bir gönderi paylaştı' : String(m.body).slice(0, 40)}`);
  if ($('#dm-list')) route();
}

/* ---------- Mesajlar listesi ---------- */
const frRow = (p, actions) => `<div class="urow"><a class="urow in" href="#/u/${encU(p.username)}">${avatarHtml(p)}<div class="who"><b>${esc(p.display_name || p.username)}</b><small>@${esc(p.username)}</small></div></a><div class="acts2">${actions}</div></div>`;
async function viewDM() {
  const tok = viewTok;
  if (!me) return needLogin('Mesajlaşmak için giriş yap.');
  app.innerHTML = '<div class="empty">Yükleniyor…</div>';
  const [fs, msgs] = await Promise.all([
    getFriendships(),
    sb.from('messages').select('id,sender,receiver,body,is_post,created_at,read_at').order('created_at', { ascending: false }).limit(300)
  ]);
  const peerOf = f => (f.requester === me.id ? f.addressee : f.requester);
  const pm = await profilesByIds([...new Set(fs.map(peerOf))]);
  if (tok !== viewTok) return;
  const has = f => !!pm[peerOf(f)];
  const incoming = fs.filter(f => f.status === 'pending' && f.addressee === me.id && has(f));
  const sent = fs.filter(f => f.status === 'pending' && f.requester === me.id && has(f));
  const friends = fs.filter(f => f.status === 'accepted' && has(f));
  const last = {}, unread = {};
  (msgs.data || []).forEach(m => {
    const peer = m.sender === me.id ? m.receiver : m.sender;
    if (!last[peer]) last[peer] = m;
    if (m.receiver === me.id && !m.read_at) unread[peer] = (unread[peer] || 0) + 1;
  });
  const when = f => new Date(last[peerOf(f)]?.created_at || f.created_at);
  friends.sort((a, b) => when(b) - when(a));
  const preview = m => !m ? 'Mesaj yaz' : (m.sender === me.id ? 'Sen: ' : '') + (m.is_post ? 'Bir gönderi paylaştı' : m.body);
  let h = `<div class="dm" id="dm-list"><div class="row dmhead"><h2>Mesajlar</h2><div class="spacer"></div><a class="btn ghost small" href="#/explore">${ic('userPlus')}Arkadaş bul</a></div>`;
  if (incoming.length) h += `<div class="trend-h">${ic('users')}Arkadaşlık istekleri</div><div class="ulist">${incoming.map(f => frRow(pm[peerOf(f)],
    `<button class="btn small" data-a="fr-accept" data-fid="${f.id}">Kabul et</button><button class="btn ghost small" data-a="fr-decline" data-fid="${f.id}">Reddet</button>`)).join('')}</div>`;
  h += `<div class="trend-h">${ic('chat')}Sohbetler</div>`;
  h += friends.length
    ? `<div class="ulist">${friends.map(f => {
        const p = pm[peerOf(f)], l = last[p.id], u = unread[p.id];
        return `<a class="urow chatrow" href="#/dm/${encU(p.username)}">${avatarHtml(p)}<div class="who"><b>${esc(p.display_name || p.username)}</b><small class="${u ? 'unr' : ''}">${esc(preview(l))}</small></div>${l ? `<span class="time">${ago(l.created_at)}</span>` : ''}${u ? `<span class="dot">${u}</span>` : ''}</a>`;
      }).join('')}</div>`
    : `<div class="empty">Henüz arkadaşın yok. <a href="#/explore" class="htag">Keşfet</a>'ten birini bul ya da profil linkini paylaş.</div>`;
  if (sent.length) h += `<div class="trend-h">${ic('send')}Gönderilen istekler</div><div class="ulist">${sent.map(f => frRow(pm[peerOf(f)],
    `<button class="btn ghost small" data-a="fr-cancel" data-fid="${f.id}">Geri al</button>`)).join('')}</div>`;
  app.innerHTML = h + '</div>';
}

/* ---------- Sohbet ---------- */
const MSG_SEL = 'id,sender,receiver,body,is_post,post_id,created_at,read_at,posts!messages_post_id_fkey(id,image_url,caption,profiles!posts_user_id_fkey(username,display_name))';
const hhmm = iso => new Date(iso).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' });
function bubble(m) {
  const mine = m.sender === me.id;
  let inner;
  if (m.is_post) {
    const p = m.posts;
    inner = p
      ? `<a class="pv" href="#/p/${p.id}"><img src="${esc(p.image_url)}" alt="" loading="lazy"><div class="pv-b"><b>@${esc(p.profiles?.username || '')}</b>${p.caption ? `<span>${esc(p.caption)}</span>` : ''}</div></a>`
      : '<div class="pv gone">Bu gönderi silinmiş</div>';
  } else inner = `<span class="mt">${esc(m.body)}</span>`;
  return `<div class="msg ${mine ? 'mine' : 'theirs'}"><div class="bub${m.is_post ? ' bpost' : ''}">${inner}</div><small class="mtime">${hhmm(m.created_at)}</small></div>`;
}
async function viewChat(username) {
  const tok = viewTok;
  const off = () => document.body.classList.remove('chatmode');
  if (!me) { off(); return needLogin('Mesajlaşmak için giriş yap.'); }
  const { data: peer } = await sb.from('profiles').select('id,username,display_name,avatar_url').eq('username', username).maybeSingle();
  if (tok !== viewTok) return;
  if (!peer || peer.id === me.id) { off(); app.innerHTML = '<div class="empty">Kullanıcı bulunamadı.</div>'; return; }
  const fs = await friendState(peer.id);
  if (tok !== viewTok) return;
  if (fs.st !== 'friends') {
    off();
    app.innerHTML = `<div class="empty"><p>@${esc(peer.username)} ile mesajlaşmak için önce arkadaş olmanız gerekiyor.</p><a class="btn" href="#/u/${encU(peer.username)}">Profile git</a></div>`;
    return;
  }
  document.documentElement.style.setProperty('--top-h', $('.top').offsetHeight + 'px');
  app.innerHTML = `<section class="chat">
    <div class="chat-h"><a class="back" href="#/dm" aria-label="Geri">${ic('back')}</a><a class="urow in" href="#/u/${encU(peer.username)}">${avatarHtml(peer)}<div class="who"><b>${esc(peer.display_name || peer.username)}</b><small>@${esc(peer.username)}</small></div></a></div>
    <div class="msgs" id="msgs"><div class="empty">Yükleniyor…</div></div>
    <form class="composer" id="mform" autocomplete="off"><input id="min" maxlength="1000" placeholder="Mesaj yaz…" enterkeyhint="send"><button class="btn" type="submit" aria-label="Gönder">${ic('send')}</button></form>
  </section>`;
  const box = $('#msgs'), seen = new Set();
  let latest = null, first = true;
  const pair = `and(sender.eq.${me.id},receiver.eq.${peer.id}),and(sender.eq.${peer.id},receiver.eq.${me.id})`;
  const markRead = async () => {
    await sb.from('messages').update({ read_at: new Date().toISOString() }).eq('receiver', me.id).eq('sender', peer.id).is('read_at', null);
    refreshBadge();
  };
  function add(rows) {
    if (tok !== viewTok || !rows.length) return;
    const atEnd = first || box.scrollHeight - box.scrollTop - box.clientHeight < 90;
    const e = box.querySelector('.empty'); if (e) e.remove();
    rows.forEach(m => { if (seen.has(m.id)) return; seen.add(m.id); latest = m.created_at; box.insertAdjacentHTML('beforeend', bubble(m)); });
    first = false;
    if (atEnd) box.scrollTop = box.scrollHeight;
  }
  async function load(initial) {
    let q = sb.from('messages').select(MSG_SEL).or(pair).order('created_at', { ascending: false }).limit(60);
    if (!initial && latest) q = q.gt('created_at', latest);
    const { data, error } = await q;
    if (tok !== viewTok) return;
    if (error) { if (initial) box.innerHTML = '<div class="empty">Mesajlar yüklenemedi.</div>'; return; }
    const rows = (data || []).reverse().filter(m => !seen.has(m.id));
    if (initial && !rows.length) box.innerHTML = '<div class="empty">Sohbeti sen başlat, bir merhaba de.</div>';
    add(rows);
    if (rows.some(m => m.sender === peer.id)) markRead();
  }
  chat = { peer, fetchNew: () => load(false) };
  const timer = setInterval(() => load(false), 8000);
  onLeave = () => { chat = null; clearInterval(timer); };
  $('#mform').addEventListener('submit', async e => {
    e.preventDefault();
    const inp = $('#min'), body = inp.value.trim(); if (!body) return;
    inp.value = '';
    const r = await sb.from('messages').insert({ sender: me.id, receiver: peer.id, body }).select(MSG_SEL).single();
    if (r.error) { inp.value = body; return toast('Gönderilemedi'); }
    add([r.data]); box.scrollTop = box.scrollHeight; inp.focus();
  });
  await load(true);
}

/* ---------- Profil fotoğrafı ---------- */
function squareJpeg(file, size = 512) {
  return new Promise((res, rej) => {
    const img = new Image(), url = URL.createObjectURL(file);
    img.onload = () => {
      const s = Math.min(img.width, img.height), sx = (img.width - s) / 2, sy = (img.height - s) / 2;
      const c = document.createElement('canvas'); c.width = c.height = size;
      c.getContext('2d').drawImage(img, sx, sy, s, s, 0, 0, size, size);
      URL.revokeObjectURL(url);
      c.toBlob(b => b ? res(b) : rej(new Error('Fotoğraf işlenemedi')), 'image/jpeg', 0.86);
    };
    img.onerror = () => rej(new Error('Fotoğraf okunamadı'));
    img.src = url;
  });
}
function changeAvatar() {
  if (!me) return;
  const inp = document.createElement('input');
  inp.type = 'file'; inp.accept = 'image/*'; inp.style.display = 'none';
  document.body.appendChild(inp);
  inp.onchange = async () => {
    const f = inp.files[0]; inp.remove(); if (!f) return;
    toast('Fotoğraf yükleniyor…');
    try {
      const blob = await squareJpeg(f);
      const path = `${me.id}/avatar-${Date.now()}.jpg`;
      const up = await sb.storage.from('photos').upload(path, blob, { contentType: 'image/jpeg', cacheControl: '31536000' });
      if (up.error) throw up.error;
      const { data: { publicUrl } } = sb.storage.from('photos').getPublicUrl(path);
      const r = await sb.from('profiles').update({ avatar_url: publicUrl }).eq('id', me.id).select().single();
      if (r.error) throw r.error;
      const m = (profile?.avatar_url || '').match(/\/photos\/(.+)$/);
      const old = m ? dec(m[1]) : '';
      if (old.startsWith(me.id + '/avatar-')) sb.storage.from('photos').remove([old]); // sadece eski profil fotoğrafı
      profile = r.data; renderAuth();
      if (curProf && curProf.id === me.id) route();
      toast('Profil fotoğrafı güncellendi');
    } catch (e) { toast('Yüklenemedi: ' + (e.message || e)); }
  };
  inp.click();
}

/* ---------- Tıklamalar ---------- */
document.addEventListener('click', async e => {
  const el = e.target.closest('[data-a]'); if (!el) return;
  const a = el.dataset.a;
  if (a === 'avatar') return changeAvatar();
  if (!a.startsWith('fr-')) return;
  if (!me) return toast('Giriş yapmalısın');
  if (a === 'fr-add') {
    el.disabled = true;
    const r = await sb.from('friendships').insert({ requester: me.id, addressee: el.dataset.id });
    if (r.error) return friendDone(r.error.code === '23505' ? 'Zaten bir istek var' : 'İstek gönderilemedi');
    return friendDone('Arkadaşlık isteği gönderildi');
  }
  if (a === 'fr-accept') {
    const r = await sb.from('friendships').update({ status: 'accepted' }).eq('id', el.dataset.fid);
    return friendDone(r.error ? 'Kabul edilemedi' : 'Artık arkadaşsınız');
  }
  if (a === 'fr-cancel' || a === 'fr-decline') {
    const r = await sb.from('friendships').delete().eq('id', el.dataset.fid);
    return friendDone(r.error ? 'İşlem yapılamadı' : (a === 'fr-cancel' ? 'İstek geri alındı' : 'İstek reddedildi'));
  }
  if (a === 'fr-remove') {
    const ok = await confirmBox('Arkadaşlıktan çıkar', `${el.dataset.n} ile arkadaşlığınız sona erecek.`, 'Çıkar');
    if (!ok) return;
    const r = await sb.from('friendships').delete().eq('id', el.dataset.fid);
    return friendDone(r.error ? 'İşlem yapılamadı' : 'Arkadaşlıktan çıkarıldı');
  }
});
