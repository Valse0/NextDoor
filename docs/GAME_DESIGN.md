# THE NEXT DOOR — Oyun Tasarım Belgesi (v1.1)

Bu belge oyunun tek gerçek kaynağıdır. Kod bu belgeyi izler. Bir kural tutmazsa önce burası güncellenir, sonra kod.

## 1. Tek cümlelik oyun

Bir odada savaş, iki kapıdan birini seç, güçlen, 10 oda sonra Kapıcı'yı yen. Bir run 8-12 dakika sürer.

## 2. Run yapısı

- 10 oda + 11. oda boss. Oda numarası HUD'da görünür.
- Oda 1: **kahraman seçimi**. Oyuncu isimsiz bir Yolcu olarak başlar; iki kapı = iki farklı kahraman (6 kahramandan rastgele 2'si). Her kahramanın kendi silahı vardır (bölüm 6). Oda 2 her zaman risk 1 savaştır (ısınma), ödül rengi rastgele.
- Oda 5: sabit elite odası (oda 4'teki iki kapı da elite: risk 3 ve risk 2, seçim ödül rengidir), çıkışında iyileşme kapısı garantili.
- Oda 10: sabit "hazırlık" odası (oda 9'daki kapılar: iyileşme veya silah yükseltme), odadan çıkınca tek bir büyük boss kapısı vardır.
- Diğer odalar kapı kurallarıyla üretilir (bölüm 3).
- Her run bir seed ile üretilir. Aynı seed aynı kapıları verir (hata ayıklama ve ileride günlük run için).

## 3. Kapı sistemi

Her oda 2 kapı sunar. Kapı üzerindeki levha 3 bilgi gösterir:

1. **İkon** = oda tipi (kılıç: savaş, kafatası: elite, kalp: iyileşme, çekiç: silah, soru: olay, sandık: risk/ödül). Oda 1'de levhada kahramanın portresi, adı ve silahı görünür.
2. **Renk** = ödül kategorisi (kırmızı saldırı, mavi hareket, yeşil can, mor özel, siyah/gri = silah veya nötr).
3. **Risk** = 1-3 kafatası (savaş odalarında zorluk seviyesi).

Oyuncu sadece levhayı görür, odanın içini asla görmez.

Kapı çifti üretim kuralları (kapıları anlamlı seçim yapar):

- Aynı çiftte iki kapı aynı oda tipi olamaz.
- Her çiftte iki kapı farklı renk olmalı (silah/nötr hariç).
- Her çiftte en az biri "güvenli" (risk 1 veya iyileşme/olay), en az biri "riskli" (risk 2-3) olmaya çalışır; ilk 2 odada ikisi de risk 1.
- Can %40'ın altındaysa kapılardan biri garanti iyileşme odası olur.
- Üst üste 3 savaş odası çıkmaz.
- Oda 5 sabit elite'tir. Rastgele elite en erken oda 7'de çıkar; run başına toplam en fazla 2 elite (oda 5 dahil). Elite'ten sonraki kapı çiftinde iyileşme garantilidir.

Levha kapının önünde, yerde bir paspas gibi durur. Kapı akışı:

1. Oyuncu levhanın üstüne yürür, "KAPIYA DOĞRU İT ▲" ipucu çıkar.
2. Kapıya doğru (yukarı) 0.38 sn itince levhanın çerçevesi dolar ve kapı seçilir. Kısayollar: levhanın üstündeyken levhaya dokunmak, klavyede Boşluk/Enter. Düğme yoktur, ekran temiz kalır.
3. Seçilen kapı açılır, diğer kapı kilitlenir.
4. Oyuncu otomatik içeri yürür.
5. Arkasındaki kapı kapanır, ekran daire perdesiyle kararır.
6. Yeni oda perde arkasında oluşturulur, perde açılır.

Kapılar odadaki savaş bitmeden açılmaz. Kapılar odanın **üst duvarında yan yana** durur (sol kapı, sağ kapı). Dikey ekranda bu en rahat okunan ve en rahat ulaşılan yerleşimdir.

## 4. Savaş (mobil)

Kontroller:

- **Görünmez, yüzen joystick**: ekranın üst şeridi (HUD) dışında herhangi bir yere dokun ve sürükle. Joystick sadece parmak ekrandayken, dokunduğun yerde hafif saydam görünür; parmak uzaklaşırsa peşinden gelir. Böylece başparmak köşeye sıkışmaz.
- **Dash = hızlı kaydırıp bırakma (flick)**: parmağı hızla bir yöne kaydırıp ekrandan kaldırınca kahraman o yöne atılır. Kural: son ~120 ms içinde en az 20 px ve saniyede 420 px üstü hareket. Yavaş sürükleyip bırakmak ya da durup bırakmak dash yapmaz. Dash hazır olunca kahramanın etrafında mavi bir halka parlar, HUD'da mavi nokta dolar. Klavye: Shift / X (yürüme yönüne).
- Saldırı **otomatik**: en yakın düşmana nişan alır ve menzildeyse vurur. Oyuncu saldırı düğmesine basmaz, sadece konumlanır.
- Duraklatma: sağ üstteki düğme, klavyede Esc / P. Uygulama arka plana geçince oyun kendiliğinden durur.
- Aktif yetenek düğmesi yok (mor upgrade'ler pasif çalışır).

Neden otomatik saldırı ve kaydırma-dash: tek başparmakla oynanır, ekranda hiç düğme yoktur, strateji "nerede durduğuna ve neyi seçtiğine" kayar.

Oyuncu başlangıç değerleri (hepsi `src/data/` içinde ayarlanabilir):

| Değer | Başlangıç |
|---|---|
| Can | 100 |
| Hasar | 10 |
| Saldırı aralığı | 0.6 sn |
| Nişan menzili | 130 px (mantıksal ekranda) |
| Hız | 140 px/sn |
| Kritik şansı / çarpan | %5 / x2 |
| Dash | 0.25 sn dokunulmazlık, 1.2 sn bekleme |

Düşmanlar (değerler `src/data/enemies.ts`):

| Düşman | Davranış | Tehdit | İlk oda |
|---|---|---|---|
| Yarasa | hızlı, az can, temasla vurur | 1 | 1 |
| Göz | mesafe tutar, yavaş mermi atar | 2 | 1 |
| Dev | yavaş, çok can, vurmadan önce kırmızı daire ile yere vurur | 3 | 1 |
| Balçık | uyarı verip zıplar, ölünce 2 küçük balçığa bölünür | 2 | 3 |
| Hayalet | görünmez olur (vurulamaz), yanıp sönerek belirir ve atılır | 2 | 4 |
| İskelet | 3 kemiği yelpaze gibi fırlatır | 2 | 5 |
| Örümcek | üstüne zıplar, yere yavaşlatan ağ bırakır | 2 | 6 |

Elitler (mini boss). Her birinin kendi saldırı seti vardır, canı yarıya inince öfkelenir (saldırıları güçlenir) ve küçük bir eskort odaya girer:

| Elit | Saldırılar |
|---|---|
| Kurt | takip eden hedef dairesi kilitlenir, sonra sıçrayıp ezer; yakında 3'lü pençe kombosu (koni). Öfkede inişte mermi halkası. |
| Örümcek Ana | 5 mermili zehir yelpazesi, oyuncuya 3 ağ havan topu (yavaşlatır), yavru örümcek çağırır, yakına gelinirse geri sıçrar. |
| Boynuzlu | duvara kadar geniş bir şerit çizer ve hücum eder; duvara çarpınca mermi halkası saçar ve 1.3 sn sersemler (ekstra hasar alır). Öfkede çift hücum; yakında tepinme. |
| Ağıtçı | ışınlanır, 2-3 kollu mermi sarmalı döndürür, 3'lü nişanlı atış yapar. |

Kural: kırmızı = tehlike. Her saldırıdan önce kırmızı uyarı (daire, şerit, koni ya da kırmızı yanıp sönme) görünür.

Zorluk: bir savaş odasının toplam tehdit bütçesi `(4 + 1.5 × odaNo) × riskÇarpanı`. Risk çarpanı: risk 1 = 1.0, risk 2 = 1.3, risk 3 = 1.7. Bütçe düşman tipleriyle rastgele doldurulur.

Her düşman saldırısı vurmadan önce görünür bir uyarı verir (0.4-0.9 sn). Adil ölüm kuralı: oyuncu hep neden öldüğünü görebilmeli. Düşmanlar kırmızı bir büyü dairesinden doğar, daire bitmeden hasar vermez.

## 5. Yükseltmeler

Kapının rengi, odanın ödül kartlarının hangi renkten geleceğini söyler. Böylece ödül rastgele değil, kapıda seçtiğin bir karardır.

Kart sayısı: risk 1 = 2 kart, risk 2 = 3 kart, risk 3 = 3 kart ve biri seviye 2 başlar. Her upgrade en fazla seviye 3.

**Kırmızı — Saldırı**
- Keskin Uç: +%12 hasar / seviye
- Hızlı El: -%10 saldırı aralığı / seviye
- Kritik Göz: +%8 kritik şansı / seviye
- Cam Kılıç (takas): +%35 hasar, -%20 maks can / seviye

**Mavi — Hareket**
- Çevik Ayak: +%8 hız / seviye
- Hafif Dash: -%15 dash bekleme / seviye
- Kayma İzi: dash'ten sonra 1.5 sn +%20 saldırı hızı
- Hız Sarhoşluğu (takas): +%20 hız, -%10 hasar / seviye

**Yeşil — Can**
- Kalp: +15 maks can ve aynı kadar iyileşme / seviye
- Kabuk: -%8 alınan hasar / seviye
- Yenilenme: oda geçişinde maks canın %6'sı kadar iyileşir / seviye
- Kan Bedeli (takas): düşman öldürünce +1 can, -%15 maks can

**Mor — Özel**
- Şok Dalgası: dash bitince çevrene hasar (hasarın %60'ı, yarıçap 50 px)
- Zincir Vuruş: kritik vuruş yakındaki bir düşmana %50 hasarla sıçrar
- Yankı: her 5. saldırı çift vurur
- Çekim (takas): düşman ölünce küçük çekim patlaması, -%10 saldırı hızı

**Renk ustalığı**: aynı renkten 3 upgrade seviyesi toplayınca küçük bonus, 5'te büyük bonus gelir (ör. kırmızı 3: +%10 hasar, kırmızı 5: kritik çarpanı x2.5). Böylece "tek renge mi gideyim, dağıtayım mı" sorusu doğar.

**Tasarlanmış sinerjiler** (kart açıklamasında yazar):
- Zincir Vuruş + Kritik Göz: zincir sıçramaları da kritik atabilir.
- Şok Dalgası + Kayma İzi: dash tek hamlede hem alan hasarı hem saldırı hızı verir.
- Kan Bedeli + Yankı: çift vuruş iki kez iyileştirir.
- Cam Kılıç + Kabuk: dengeyi tutarsan çok güçlü, dalgın kalırsan tek vuruşta ölürsün.

**Strateji ve şans dengesi**: strateji kapıda ve kart seçiminde, şans kartların çekilişinde ve olaylarda. Kartlar renkten rastgele çekilir (aynı kart tekrar gelirse seviye atlar, bu yüzden "elimdekini mi güçlendireyim, yenisini mi alayım" sorusu doğar). Şansı yumuşatmak için: her kart seçiminde bir kez **yeniden çek** hakkı (run başına 2 hak). Şansı büyütmek için: sandık odaları ve olaylar bilerek bahis içerir.

## 6. Oda tipleri

| Oda | İkon | Ne olur | Ödül |
|---|---|---|---|
| Savaş | kılıç | düşman dalgası | kapı renginden kartlar |
| Elite | kafatası | tek elit (bölüm 4), yarı cana inince küçük eskort | 3 kart, biri seviye 2 |
| İyileşme | kalp | savaşsız, kapılar açık | maks canın %40'ı |
| Silah | çekiç | savaşsız | silahı +1 seviye yükselt (maks 3) |
| Olay | soru | 3 sabit olay (aşağıda) | olaya göre |
| Risk/ödül | sandık | oyuncu bahse girer | büyük ödül ya da ceza |

MVP olayları:
- Gizemli Sunak: maks canın %10'unu ver, mor kart seç.
- Tüccar Hayalet: 20 can öde, istediğin renkten 1 kart al.
- Lanetli Sandık (risk/ödül): aç; %50 seviye 2 kart, %50 canın %20'sini kaybet.

Kahramanlar ve silahları (oda 1'de seçilir; silah her seviyede evrilir, değerler `src/data/weapons.ts` ve `src/data/heroes.ts`):
- **Savaşçı — Kılıç**: yakın yay vuruşu, alan hasarı, hafif geri itme. Seviye yükselince yay genişler.
- **Büyücü — Asa**: uzaktan ateş topu. Seviye yükselince ek ateş topu.
- **Haydut — Hançer**: çok hızlı, kısa menzil, kritik bonusu. Seviye yükselince hız ve kritik artar.
- **Okçu — Yay**: en uzun menzil, ok düşmanları delip geçer (seviye başına +1 delme), seviye 3'te çift ok.
- **Şifacı — Topuz**: orta yay vuruşu, her öldürmede can kazandırır (2/3/4), geri iter.
- **Barbar — Balta**: yavaş ama çevresinde 360° dönen dev vuruş, güçlü geri itme.

## 7. Boss: Kapıcı

Büyük siyah-beyaz bir kapı bekçisi, arkasında dev bir kapı. Can: çok yüksek (ilk hedef ≈ 25 normal düşman değeri). 3 faz (%100, %66, %33):

1. **Faz 1**: yerden ezme (3 sn aralıkla büyük kırmızı daire uyarısı) ve yavaş yürüyüş.
2. **Faz 2**: mermi halkası (ortadan çevreye) + ezme devam eder.
3. **Faz 3**: Koşucu çağırır, hareketi hızlanır, mermi halkası sıklaşır.

Boss odasının üst duvarında tek, büyük, kilitli bir kapı durur. Her saldırıda net uyarı vardır. Yenilince kapı paramparça olur ve "Kapı Açıldı" ekranı çıkar. İlk boss'un hedefi: 8-9 odayı iyi seçimlerle geçmiş bir oyuncu kazanır, savruk oynayan ölür.

## 8. Run sonu

MVP'de kalıcı ilerleme yok. Sonuç ekranı: ulaşılan oda, alınan upgrade'ler, süre. "Tekrar dene" tek dokunuş. (Kalıcı açılımlar MVP'den sonra: yeni silah, başlangıç bonusu.)

## 9. Görsel kimlik

- Beyaz zemin, çizgi tuğla duvar, kemerli kapılar, başka dekor yok.
- Tüm çizimler sahibinin hazırlattığı beyaz zeminli, sade siyah çizgi (line-art) görsellerden kesilir (`assets-src/`). `scripts/extract-art.py` çizgileri ayırır, dış beyazı şeffaf yapar, içleri beyaz bırakır ve tek bir atlas üretir (`public/assets/art/`). Kahramanların 2-3 karelik yürüme, saldırı ve dash pozları vardır.
- Renk sadece kapı levhalarında, kartlarda, upgrade ikonlarında ve vurgularda. Kırmızı = tehlike.
- Renk paleti: beyaz `#FFFFFF`, siyah `#111111`, kırmızı `#E63946`, mavi `#3A86FF`, yeşil `#2EC47A`, mor `#9B5DE5`.
- Mantıksal ekran 360x640, 2x çözünürlük; çizgiler yumuşak kenarlı (antialias açık, `pixelArt` kapalı).
- Vuruş hissi: kısa hit-stop (40-60 ms), ekran sarsıntısı (hafif), hasar sayıları, düşman ölümünde parçalanma, dash'te iz.

## 10. Ekran yerleşimi (dikey)

- Üst bar: can çubuğu, dash noktaları, oda no (örn. 4/10), silah ve seviyesi, duraklatma düğmesi; altında alınan upgrade'ler (renk renk). Elit/boss can çubuğu odanın üst duvarının hemen içinde.
- Orta: oda (şu an görünen tek oda); kapılar üst duvarda, levhalar kapıların önünde yerde.
- Alt: boş. Joystick nereye dokunursan orada çıkar.
- Seçim kartları ve oda geçişi tam ekran katman olarak açılır.

## 11. MVP kapsamı dışı

Aktif yetenek düğmesi, mağaza/para, kalıcı meta ilerleme, birden fazla boss, çok dil, bulut kaydı. Bunlar sonra düşünülür. (Çok karakter artık var: 6 kahraman, her biri bir silah.)

## 12. Asset ve lisans

Görseller sahibinin kendi hazırlattığı çizimlerdir (bkz. `CREDITS.md`). Sesler kodla üretilir (WebAudio). Dışarıdan asset eklenirse lisansı kontrol edilir ve `CREDITS.md`'ye yazılır.
