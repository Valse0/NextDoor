# The Next Door

Minimalist beyaz-siyah çizgi (line-art) roguelite. Her odada iki kapı: birini seç, savaş, güçlen, 10 oda sonra Kapıcı'yı yen.

Platform: önce web (itch.io), sonra Android APK. Dikey ekran, tek başparmakla oynanır.

## Belgeler

- [Oyun tasarımı](docs/GAME_DESIGN.md): tüm kurallar ve sayılar
- [Yol haritası](docs/ROADMAP.md): MVP aşamaları
- [AGENTS.md](AGENTS.md): kodlayan ajanlar için proje kuralları

## Durum

0.3.0: baştan sona oynanabilir (10 oda + boss). 6 kahraman, 7 düşman, 4 elit, 16 yükseltme. Düğmesiz kontrol: görünmez joystick + kaydırarak dash. Sıradaki: M5 cila ve yayın (itch.io, APK).

Canlı sürüm: https://the-next-door-pi.vercel.app

## Çalıştırma

```
npm install
npm run dev      # geliştirme (telefonda aynı ağdan açılır)
npm run build    # üretim derlemesi (dist/)
npm run check    # kapı kurallarını 5000 sahte run ile test eder
python3 scripts/extract-art.py   # assets-src çizimlerinden atlası yeniden üretir (Pillow, numpy, scipy)
```
