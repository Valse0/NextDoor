# The Next Door

Minimalist beyaz-siyah pixel-art roguelite. Her odada iki kapı: birini seç, savaş, güçlen, 10 oda sonra Kapıcı'yı yen.

Platform: önce web (itch.io), sonra Android APK. Dikey ekran, tek başparmakla oynanır.

## Belgeler

- [Oyun tasarımı](docs/GAME_DESIGN.md): tüm kurallar ve sayılar
- [Yol haritası](docs/ROADMAP.md): MVP aşamaları
- [AGENTS.md](AGENTS.md): kodlayan ajanlar için proje kuralları

## Durum

M0 ve M1 tamam: oda, iki kapı, kapı seçimi ve oda geçişi çalışıyor. Savaş M2'de gelecek.

## Çalıştırma

```
npm install
npm run dev      # geliştirme (telefonda aynı ağdan açılır)
npm run build    # üretim derlemesi (dist/)
npm run check    # kapı kurallarını 5000 sahte run ile test eder
```
