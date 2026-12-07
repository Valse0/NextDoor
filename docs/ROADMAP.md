# ROADMAP — MVP aşamaları

Her aşama bittiğinde oyun çalışır durumda olmalı. Bir aşama bitmeden diğerine geçilmez.

## M0 — İskelet ✅
Vite + Phaser + TypeScript, dikey 360x640 ekran, boş Run sahnesi, GitHub Pages'e otomatik yayın (telefonda test linki).
Bitti sayılır: telefonda linki açınca beyaz ekranda bir kare hareket ediyor.

## M1 — Oda ve kapı döngüsü ✅
Çizgili oda, joystick ile hareket, iki kapı + levha, kapı seçimi, daire perdeli geçiş, 10 oda boyunca (boş) ilerleme.
Bitti sayılır: iki kapıdan birini seçip sonraki odaya geçebiliyorum, sonrakini önceden göremiyorum.

## M2 — Savaş ✅
Otomatik saldırı, Dash, Koşucu/Atıcı/Dev düşmanları, uyarı daireleri, can, ölüm, oda temizlenince kapıların açılması, vuruş hissi (hit-stop, sarsıntı).
Bitti sayılır: odada düşmanları kesmek eğlenceli.

## M3 — Yükseltmeler ve oda çeşitliliği ✅
16 upgrade, renk ustalığı, kart seçim ekranı, 6 oda tipi, kapı çifti üretici (kurallar GAME_DESIGN.md bölüm 3), 3 silah.
Bitti sayılır: iki run birbirine benzemiyor, kapı seçimleri düşündürüyor.

## M4 — Boss ve run akışı ✅
Kapıcı (3 faz), elite odası, sonuç ekranı, tekrar dene.
Bitti sayılır: baştan sona oynanabilir bir run.

## M5 — Cila ve yayın
Ses (Kenney), müzik, menü, denge ayarı, itch.io sayfası, Capacitor ile APK (GitHub Actions).
Bitti sayılır: itch.io'da oynanıyor ve APK telefonda kurulabiliyor.
