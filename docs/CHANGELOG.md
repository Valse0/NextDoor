# CHANGELOG

## 2026-12-07 (2)
- M0 + M1: Vite + Phaser + TypeScript iskeleti, dikey 360x640 ekran (2x çözünürlük), floating joystick, klavye (WASD/ok + Boşluk/Enter).
- Oda, üst duvarda iki kapı, kapı levhası (renk şeridi, ikon, risk kafatasları), GİR düğmesi, kapı açılma/kilitlenme, daire perdeli geçiş, arkada kapanan kapı.
- Kapı çifti üreteci (`src/systems/rooms.ts`) tasarım kurallarıyla; `npm run check` 5000 sahte run ile kuralları doğrular.
- GitHub Pages iş akışı (`.github/workflows/pages.yml`).
- Test yardımcıları: `?seed=123` aynı seed, `?hp=30` düşük canla başlat.
- GEÇİCİ: M1'de savaş yok, savaş odaları can düşürür (`applyTempM1Damage`), M2'de kaldırılacak. Karakter ve ikonlar geçici piksel çizimleri, Kenney 1-Bit Pack gelince değişecek.

## 2026-12-07
- Tasarım belgesi v1, yol haritası, AGENTS.md ve README eklendi (kod henüz yok).
