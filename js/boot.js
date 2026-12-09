/* slog – boot.js: en son yüklenir, tüm dosyalar hazır olunca başlatır */

// "+" butonu her zaman tam ortada olsun. Diğer buton sayısı çift ise (toplam tek)
// + ortaya alınır; tek ise ortalamak mümkün olmadığı için olduğu yerde kalır.
(function centerPlus() {
  const nav = $('#tabs'); if (!nav) return;
  const plus = nav.querySelector('.plus'); if (!plus) return;
  const others = [...nav.children].filter(x => x !== plus);
  if (others.length % 2 === 0) nav.insertBefore(plus, others[others.length / 2] || null);
})();

init();
