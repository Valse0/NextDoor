# CHANGELOG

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
