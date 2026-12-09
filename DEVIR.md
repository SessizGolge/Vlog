# DEVIR – Slog (vlog.straylab.site)

Son güncelleme: 2026-12-09 (Slog v2)

## Hedef
Herkesin kullanabileceği, fotoğraf çekip paylaşılan bir vlog sitesi. Ege'nin
14 Aralık doğum günü hediyesi. Ege'ye özel: hazır hesap + doğum günü karşılama
ekranı, yürüyüşler için konum/harita, gizli doğum günü sürprizi.

## Kararlar
- Statik site (HTML/CSS/JS, build yok) -> GitHub Pages, domain: vlog.straylab.site
- Backend: Supabase (Auth: sadece Google, Postgres, Storage bucket: photos)
- Akış herkese açık
- Anahtar/şifre bu dosyaya YAZILMAZ. URL + anon key sadece js/config.js içinde.
- Google OAuth için PKCE akışı (hash routing ile çakışmasın diye)
- Ege'nin e-postası repoda YOK; vip_users tablosuna SQL Editor'den elle girilir

## Plan
- [x] 1. Proje iskeleti + DEVIR.md
- [x] 2. supabase/schema.sql (tablolar, RLS, tetikleyici, storage, my_welcome)
- [x] 3. css/style.css
- [x] 4. index.html + js/config.js (placeholder) + CNAME
- [x] 5. js/app.js (giriş, akış, yeni gönderi, harita, profil, karşılama, sürpriz) – node --check temiz
- [ ] 6. Supabase kurulumu (kullanıcı): schema çalıştır, Google provider, config.js doldur, vip_users satırı
- [ ] 7. GitHub'a yükle + DNS CNAME (vlog -> <kullanici>.github.io) + Pages'te custom domain + HTTPS
- [ ] 8. Test (kullanıcı hata çıktısı iletir)

## Şu anki adım
Kod hazır, 6. adım kullanıcıda.

## Değişen dosyalar
DEVIR.md, CNAME, index.html, css/style.css, js/config.js, js/app.js, supabase/schema.sql

## Sonraki adım
Kullanıcı Supabase kurulumunu yapınca test hatalarını düzeltmek.
Fikirler (sonra): yorumlar, takip, profil fotoğrafı yükleme, likes sayısını SQL view ile optimize.

## Yayın (2026-12-09)
- [x] git init, ilk commit, SessizGolge/Vlog (main) push tamam
- [x] Pages açıldı (main /), cname vlog.straylab.site. [ ] HTTPS enforce: sertifika bekleniyor (authorization_pending), DNS CNAME vlog -> sessizgolge.github.io gerekli; sonra: gh api -X PUT repos/SessizGolge/Vlog/pages ile https_enforced=true
- [x] js/config.js dolduruldu ve push edildi (URL yazım hatası subabase -> supabase düzeltildi)
- [x] Embed hatası düzeltildi: profiles!posts_user_id_fkey (posts-profiles arasında likes üzerinden ikinci ilişki vardı)
- [x] Harita: sayfa kaymasi giderildi (body.mapmode, harita fixed, ust bar/sekme arasi)

## Tasarım turu (2026-12-09)
- [x] Profil sekmesi kaldırılacak (3 sekme: Akış, Harita, Paylaş); profile sağ üst menüden gidilir
- [x] Tema: siyah-mavi (koyu, mavi tonları), harita da koyu CARTO karoları
- [x] Emojiler -> kodla çizilen SVG ikonlar (index.html + js/app.js)
- [x] Animasyonlar: kart giriş fade/yükselme, görsel fade, beğeni pop, silme daralma, toast/modal/menü fade, arka plan ışık kayması (reduced-motion saygılı)
- [x] Logo: logo.svg (başlık) + favicon.svg (sekme ikonu) + varsa PNG apple-touch-icon
- [x] Hepsi bitince push

## Slog v2 (2026-12-09)
- İsim: site artık "Slog" (Stray + Log; vlog = video blog olduğu için). Alan adı hâlâ vlog.straylab.site (DNS/Google OAuth/Supabase URL'leri buna bağlı; taşımak istenirse hepsi birlikte değişmeli).
- Harita: CARTO karoları "API key required" döndürüyordu -> Esri World Dark Gray (anahtarsız) + CSS ile mavi ton.
- Sekmeler: Akış, Keşfet, [+], Mesajlar, Harita. + butonu her zaman ortada (js/boot.js centerPlus; diğer buton sayısı çiftse).
- Etiketler: sabit etiket yok. Açıklamaya #etiket yazılır; # yazınca öneri çıkar (en çok kullanılandan). Etiketler post_tags tablosunda, sayaç tag_counts view'ünde; viral = kullanım sayısı.
- Keşfet: #etiket / @kişi / kelime araması. Etiket linkleri #/explore/%23etiket.
- Yorumlar (comments), paylaş penceresi (link kopyala, native share, arkadaşa DM ile gönder -> post önizlemeli mesaj), tek gönderi sayfası #/p/<id>.
- Arkadaşlık (friendships: istek/kabul/çıkar), DM (messages, sadece kabul edilmiş arkadaşlar; realtime + 8sn yoklama), okunmamış rozeti.
- Profil: fotoğraf değiştirme (photos/<uid>/avatar-*.jpg), profil linkini kopyala/paylaş.
- Dosyalar: js/app.js (çekirdek, akış, yeni gönderi, harita, profil), js/social.js, js/dm.js, js/boot.js (init burada), supabase/migration_2.sql
- [ ] KULLANICI: supabase/migration_2.sql dosyasını Supabase SQL Editor'de BİR KEZ çalıştır (yorum/DM/arkadaş/etiket tabloları bunsuz çalışmaz; akış eski haliyle yine açılır).
- [ ] İsteğe bağlı: Supabase > Database > Replication'da messages/friendships realtime açık olmalı (migration bunu dener).
