# DEVIR – Vlog (vlog.straylab.site)

Son güncelleme: 2026-12-09 (tasarım turu tamam)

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
