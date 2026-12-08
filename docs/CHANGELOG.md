# CHANGELOG

## 0.3.0 - Yeni görünüm, yeni kontroller, yeni elitler

- Görseller: sahibinin hazırlattığı çizimlerden (assets-src) kesilen line-art atlası (`scripts/extract-art.py` -> `public/assets/art/`). Kenney 1-Bit Pack artık kullanılmıyor. Yumuşak kenarlı çizim için `pixelArt` kapatıldı.
- Kontroller: görünmez, yüzen joystick (HUD dışında her yere dokun). Dash düğmesi kalktı: hızlı kaydırıp bırakma = dash. GİR düğmesi kalktı: levhaya yürü ve kapıya doğru it (veya levhaya dokun). Duraklatma menüsü (ses aç/kapat), arka plana geçince otomatik duraklatma.
- 6 kahraman, her biri kendi silahıyla: Savaşçı (kılıç), Büyücü (asa), Haydut (hançer), Okçu (yay, yeni), Şifacı (topuz, yeni), Barbar (balta, yeni). Oda 1 artık kahraman seçimi; kahramanların yürüme/saldırı/dash pozları var.
- Yeni düşmanlar: Balçık (bölünür), Hayalet (görünmez olur), İskelet (kemik yelpazesi), Örümcek (yavaşlatan ağ).
- Elitler yeniden tasarlandı: "Dev + rastgele mod" yerine kendi saldırı setleri olan 4 mini boss (Kurt, Örümcek Ana, Boynuzlu, Ağıtçı); yarı canda öfke ve eskort.
- Düşmanlar kırmızı büyü dairesinden doğar; boss odasında tek büyük kilitli kapı, boss ölünce kapı kırılır.
- Yeni arayüz: çift çizgili çerçeveler, ikonlu kartlar, kahraman portreli sonuç ekranı, yeni menü. HUD'a dash noktaları ve duraklatma düğmesi eklendi; oda biraz aşağı alındı, böylece HUD kapıların üstüne binmiyor.
- Test: `?hero=<silah>` ve `?elite` (veya `?elite=wolf|brood|fiend|banshee`) parametreleri.

## 0.2.0 - Oynanabilir sürüm (M2-M5)

- Kenney 1-Bit Pack sprite'ları entegre edildi (CC0, bkz. CREDITS.md).
- Savaş sistemi: otomatik nişan, Dash (i-frame), telegraph'lı düşman saldırıları, hit-stop, ekran sarsıntısı, hasar sayıları.
- Düşmanlar: runner, shooter, brute, elite (+mod), boss "Kapıcı" (3 faz).
- 16 yükseltme (4 renk x 4), renk ustalığı bonusları, reroll, olaylar (sunak, tüccar), lanetli sandık.
- Kapı kuralları: oda 5 sabit elit çifti (HP < %40 ise biri iyileşme), heal-after-elite, 3 savaş üst üste yok.
- Prosedürel ses (WebAudio), menü, kayıt (en iyi oda / zafer sayısı).
- Test araçları: ?skipmenu ?seed ?room ?bot ?god ?speed ?debug; npm run check (5000 run kapı kuralı simülasyonu).

## 2026-12-07 (2)
- M0 + M1: Vite + Phaser + TypeScript iskeleti, dikey 360x640 ekran (2x çözünürlük), floating joystick, klavye (WASD/ok + Boşluk/Enter).
- Oda, üst duvarda iki kapı, kapı levhası (renk şeridi, ikon, risk kafatasları), GİR düğmesi, kapı açılma/kilitlenme, daire perdeli geçiş, arkada kapanan kapı.
- Kapı çifti üreteci (`src/systems/rooms.ts`) tasarım kurallarıyla; `npm run check` 5000 sahte run ile kuralları doğrular.
- GitHub Pages iş akışı (`.github/workflows/pages.yml`).
- Test yardımcıları: `?seed=123` aynı seed, `?hp=30` düşük canla başlat.
- GEÇİCİ: M1'de savaş yok, savaş odaları can düşürür (`applyTempM1Damage`), M2'de kaldırılacak. Karakter ve ikonlar geçici piksel çizimleri, Kenney 1-Bit Pack gelince değişecek.

## 2026-12-07
- Tasarım belgesi v1, yol haritası, AGENTS.md ve README eklendi (kod henüz yok).
