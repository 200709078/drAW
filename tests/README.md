# Regresyon testleri

Bütün testler tek komutla çalışır:

```sh
npm test            # node --test tests/*.test.cjs, ardından playwright test
npm run typecheck   # src ve electron için strict tip denetimi
npx playwright test # yalnız tarayıcı testleri
```

Playwright (`playwright.config.ts`, `tests/browser.spec.ts`) Vite'ı kendisi
`127.0.0.1:4178`'de başlatır (drAW2D/3D 4173, awPDF 4175, awDOC 4176, awCELL 4177
kullanır). `/usr/bin/chromium` varsa onu, yoksa `npx playwright install chromium`
ile kurulanı kullanır. On test: `storage-ui` (PC ve tahta), `guides-ui`
(1600 ve 760 px, tahta açık/kapalı), `crop-ui` (iki test: bağlı fotoğrafı fareyle
alt kenardan kırpma, Önceki/Sonraki düğmelerinin yeri, geri açma ve Geri al; bağ
koptuktan sonra soluk ada dokunup son fotoğrafı yeni çizimde açma; sayfa yalnız
hazırlar, sürüklemeyi ve denetimi `browser.spec.ts` yapar), metin (`text-browser.cjs`) ve alıntı
(`quick-capture-browser.cjs`) tarayıcı testleri. Sayfalar CDP üzerinden
`Runtime.evaluate` ile yoklanır, çünkü alan seçimi sayfasının CSP'si
Playwright'ın `waitForFunction`'ını engeller. Sürüm iş akışı da `npm test`
çalıştırır; bir test kırılırsa sürüm çıkmaz.

Aşağıdaki sayfalar elle de açılabilir. Arayüz kontrolü için `npm run dev` komutunu çalıştırıp Vite adresinde
`/tests/storage-ui.html?tahta=1` sayfasını açın. Sayfa test sonunda `PASS`
veya `FAIL` sonucunu gösterir. Test, gerçek uygulama arayüzünü ve bellekte
tutulan sahte masaüstü depolamasını kullanır; kullanıcının çizim dosyalarına erişmez.

Standart profil için aynı sayfayı `?tahta=1` olmadan açın. Kalınlık paletinin
değerleri, dört şeklin çizgi kalınlığı ve kayıt/undo/redo sonrası korunması,
iki silginin göstergesi %25, %100 ve %400 yakınlaştırmada da kontrol edilir.
Tahtada çizgi silgisinin palet değerinden %10 büyük olması, normal silginin
bundan %10 daha büyük olması ve iki silginin de 4 saniye işlem yapılmayınca
Normal Kalem'e dönmesi sınanır. Zamanlayıcının dokunma/kalem/fare teması,
çoklu temas, iptal ve araç değişimi kontrolleri `eraser-idle.test.cjs` içindedir.

Metin aracı için `/tests/text-ui.html` ve `/tests/text-ui.html?tahta=1`:
araç düğmelerinin tek seçimi, metni bitirme, yeni çizim/kapanış öncesi kayıt,
kayıt hatası, metin içi klavye kısayolları, yeniden düzenleme, taşıma,
boyutlandırma, silme ve undo/redo kontrol edilir.

Vite açıkken `node tests/text-browser.cjs`, Linux PC/tahta, Windows tahta ve
web senaryolarındaki 55 metin kontrolünü çalıştırır. Linux tahta senaryosunda
klavye isteğinin odaktan sonra gönderilmesi, yeni/eski metin, araç değiştirme,
geciken yanıt, hata sonrası yeniden deneme ve dış pencereye odak sınanır.
`screen-keyboard.test.cjs`, çalışan ETA/Onboard seçimi, süreç başlatma,
geciken D-Bus arayüzü, iptal, süreç temizliği ve IPC erişimini sınar.

Gerçek Electron/preload ile sistem çağrılarını sınamak için (Linux):

```sh
npm run build
dbus-run-session -- env ELECTRON_RUN_AS_NODE= npx electron --no-sandbox tests/screen-keyboard-electron.cjs
```

Bu test `/usr/bin/python3` için `dbus` ve `gi` modüllerini kullanır. Geçici
bir tam ekran pencere açar; çalışırken pencere odağını değiştirmeyin. Ayrı
D-Bus oturumunda taklit ETA ve Onboard servisleriyle gerçek `gdbus` çağrıları,
Türkçe metin girişi, yeniden düzenleme ve Yeni Çizim kontrol edilir. Geçici
profil ve bellekteki çizimlerle çalışır; sistem klavyesini açmaz veya ayarlarını
değiştirmez. Fiziksel tahtada gerçek klavyenin görünmesi ayrıca denenmelidir.

Kullanılan sistem arayüzleri: [ETA Klavye](https://github.com/pardus/eta-keyboard/blob/master/src/adaptor.h)
ve [Onboard](https://github.com/onboard-osk/onboard/blob/main/Onboard/OnboardGtk.py).

Kılavuzlar için `/tests/guides-ui.html` ve `/tests/guides-ui.html?tahta=1`:
gerçek tuval piksellerinde kareli/yatay/dikey çizgilerin görünürlüğü, zoom,
kesirli kaydırma ve Yeni Çizim sonrası palet sıfırlaması kontrol edilir.
Ayrıca kılavuz paletinin açılıp kapanmasını ve drAW düğmesiyle araç çubuğunun
katlanıp açılmasını sınar. Araç çubuğu her zaman alttadır; sığmayan düğmeler
sağ uçtaki ☰ menüsüne geçer. Menüsüz çubuk için geniş (ör. 1600px), ☰ menüsü
için dar (ör. 760px) pencerede açın; dar pencerede kılavuz paletinin menüde
yerinde açılması ve menünün kapanması da sınanır. Bu sayfa masaüstü başlık çubuğunun tuval ofsetini de kullanır; farklı
pencere boyutları ve piksel yoğunluklarıyla çalıştırılabilir.

Ekran alıntısını sınamak için Vite sunucusu açıkken:

```sh
node scripts/build-preloads.mjs
node tests/quick-capture-browser.cjs
```

Chromium kurulu olmalıdır; farklı bir konum için `CHROMIUM` ortam değişkenini
ayarlayın. Vite farklı bir porttaysa `DRAW_TEST_URL=http://127.0.0.1:5179`
kullanılabilir. Test, gerçek seçim HTML'ini ve Electron'un kullandığı `.cjs`
kodunu yapay bir ekran görüntüsü ve sahte IPC ile açar; masaüstünüzün görüntüsünü almaz.
Parmak/kalem/fare, iki yönde sürükleme, ikinci parmak, iptal, küçük seçim,
yüksek DPI ve boş kenarlı kaynaklarda koordinatlar kontrol edilir.

`quick-capture-ui.html`, PC/tahta panelini, web/mobilde kapalı olmasını,
Tam Ekran yerleşimini, Alan ölçülerini, başlık çubuğu, zoom, araç değişimi,
undo/redo ve gecikmiş sonuçları sınar. Panel önizlemeleri test sırasında
`/tmp/draw-quick-capture-pc.png` ve `/tmp/draw-quick-capture-board.png` olarak yazılır.

`quick-capture.test.cjs` ana süreç davranışını sahte Electron pencereleriyle;
`record-limit.test.cjs` son 30 kaydın tutulmasını ve kayıt hatasında verilerin
korunmasını bellekteki depolamayla sınar. Bunlar gerçek Windows veya fiziksel
akıllı tahta doğrulaması yerine geçmez.

`coordinate-axes.test.cjs` Koordinat Düzlemi aracını (eksen takımı) sınar: dokunma ve sürüklemeyle
yerleşme (kare köşesine oturma, dört bölge / I. bölge), seçenek düğmeleri ve bu
cihazda hatırlanan son seçim, kenar tutamacıyla birim birim uzatma, köşeden
orantılı büyütme, taşırken kareye oturma, yalnız eksen çizgisinden seçilme,
Çizgi Silgi / Normal Silgi, geri alma, kayıt biçimi (eksensiz çizimde alan
yazılmaz, eski ve bozuk kayıtlar açılır).

`shape-recognizer.test.cjs` Sihirli Kalem'i sınar: sabit tohumlu gürültüyle elle
çizilmiş gibi çember (başlangıcı geçse de), elips, dikdörtgen, kare, üçgen, dik
üçgen (döndürülmüş de; açı tam 90°) ve düz çizgi (yatay/dikey/45°'ye oturma,
30° korunur) her tohumda tanınır; S eğrisi, açık yay, sekiz, karalama, zikzak ve
küçük çizimler olduğu gibi kalır. Araçta: şekil aynı renk ve şekil kalınlığıyla
(tahtada yarı; `storage-ui` bunu her kalınlıkta Sihirli Kalem'le çizilen dikdörtgenle de sınar) gelir, bir geri al elle çizilmiş hâli getirir, ikincisi siler;
normal kalem hiçbir zaman şekle çevirmez.

Alıntı testleri, tek ekranlı Linux'ta farklı ekran kimliklerini ve JavaScript'in
kesin temsil aralığını aşan kimlikleri de kapsar. Tam Ekran/Alan için 4K kaynak,
ikinci ekran, değişen hedef ekran, boş görüntü ve düşük çözünürlük sınanır.

Ana süreç testleri ayrıca tek PNG kodlamasını, seçim penceresine ikili veri
gönderimini, paletle hazırlanan gizli pencerenin yeniden kullanılmasını ve
süresi dolunca/ekran değişince/pencere kapanınca atılmasını sınar.

Gerçek Electron ve masaüstü yakalaması için:

```sh
npm run build
npx electron tests/quick-capture-electron.cjs
```

Bu kontrol gerçek ekranı kullanır ve geçici drAW/alan seçimi pencereleri açar;
çalışırken bu pencerelerin odağını değiştirmeyin. Geçici profil ve bellekteki
çizim deposuyla çalışır, görüntüleri dosyaya yazmaz. Kamera düğmesinin yalnız
paleti açmasını, Tam Ekran ve Alan akışlarını, özgün piksel ölçülerini ve
tuvale eklenince geri almanın etkinleşmesini sınar. GNOME/X11 üzerinde %125
ölçekle geçti; fiziksel tahta ve Windows kontrolleri ayrıca yapılmalıdır.
