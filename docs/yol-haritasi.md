# drAW yol haritası

Bekleyen işler, kullanıcı istekleri ve fiziksel tahtada doğrulanacaklar. Bir madde
kullanıcı açıkça istemeden uygulanmaz. Yeni istekler tarihle eklenir.

## Play Console önerileri (2026-12-29, üretim sürüm kontrol panelinden; öneri, kodlanmadı)

Kullanıcı: "diğer uygulamalarda da buna benzer öneriler varsa dikkate alalım gerekli olanları". Yayını
engellemiyorlar; kullanıcı istemeden uygulanmaz. Kilitlenme ve ANR yok.
- **Kenardan kenara ekran (Android 15, SDK 35+):** Play `EdgeToEdge.enable()` çağırmayan her uygulamaya bu uyarıyı
  veriyor. Uygulama Capacitor 8 (hedef SDK 36); Capacitor'ın SystemBars'ı içeriği sistem çubuklarının dışında
  tutuyor, telefonda çubuk altında kalan içerik görülmedi. Değerlendirme: şimdilik gerekli değil; Android 15+ bir
  cihazda (çentikli, gezinme çubuklu) bir kez bakılmalı.
- **R8 (minify) kapalı:** isteğe bağlı; paketin çoğu web dosyası olduğundan kazanç küçük, Capacitor eklentileri için
  keep kuralları ve cihazda deneme gerekir. Değerlendirme: gerekli değil.

## Paket bilgisindeki e-posta (2026-11-06, kullanıcı bildirdi)

Pardus ETAP tahtada Paket Kurucu'nun Detaylar sekmesinde drAW ailesinde olmayan `madematik@madematik.com` görünüyordu,
awPDF'te `ademvarol@madematik.com`. Kaynak 2026-11-03'te düzeltilmişti ama o tarihten sonra sürüm çıkmamıştı;
yeni sürüm bu adresi taşır. Aynı sürümde drAW'ın paket açıklaması Türkçe oldu ("drAW — Etkileşimli tahta ve çizim uygulaması"; İngilizce `synopsis` kaldırıldı). **Yapıldı (2026-11-06).**

## Kullanıcı kararı / isteği bekleyenler

- **Sayılar gizliyken çentikler de yok (2026-12-28, kullanıcı isteği; 0.0.15'te yayında):** "drAW da koordinat
  eksenlerinde sayıları gizleyince sayılara ait çizgiler de gözükmesin. yerelde kodla ve dene". `drawCoordinateAxes.ts`
  çentikleri yalnız Sayılar açıkken çizer (ekran, küçük resim); eksen çizgileri, oklar, x, y ve O kalır. Test:
  `tests/coordinate-axes.test.cjs` (kayıt tutan bağlam: sayılar kapalı 0 çentik, açık 20 çentik + 20 sayı); tarayıcıda
  ekran görüntüsüyle denendi.
- **Koordinat düzleminin ızgarası tahtada görünür mü? (2026-12-28, kullanıcı sorusu; kullanıcı "evet kodla"; 0.0.15'te yayında):** "koordinat
  eksenlerindeki kareli zemin de klavuz çizgilerindeki gibi akıllı tahtada gözükecek değil mi? Daha önce ilk sürümde klavuz
  çizgileri akıllı tahtada gözükmemişti." Bugün: sayfanın kılavuzu tahtada koyulaşır (`#94a3b8`, 2 px, yakınlaştırmayla
  incelmez; PC'de `#d1d5db`, 1 px), ama düzlemin kendi ızgarası her yerde `#e5e7eb` (kılavuzun PC renginden de açık) ve
  eksen kalınlığının yarısı (tahtada 1,5, yakınlaştırmayla değişir). İlk sürümde tahtada görünmeyen `#d1d5db`'den açık
  olduğu için tahtada büyük olasılıkla görünmez. Öneri: tahta kipinde düzlemin ızgarası `#b8c2d0` (tahta kılavuzundan
  yine açık, "kılavuzdan açık" kararı korunur) ve 2 px; PC ve telefon aynı kalır. Fiziksel tahtada denenmeli.
  **Yapıldı:** `AxesStyle.board` (`DocumentRenderer.axesStyle()` tahtada verir): ızgara `AXES_GRID_COLOR_BOARD` `#b8c2d0`,
  `AXES_GRID_WIDTH_BOARD` 2; küçük resimler PC görünüşünde kalır. Test: `tests/coordinate-axes.test.cjs`; `?tahta=1` ile
  tarayıcıda ekran görüntüsü alındı (ızgara belirgin, eksenlerden açık). Fiziksel tahtada denenmeyi bekliyor.
- **Yayın 0.0.15 (2026-12-28, kullanıcı: "pardon drAW yayınlanacak" / "incelemeye de gönderebilirsin"):** yukarıdaki iki
  değişiklik. GitHub sürümü v0.0.15 (bütün paketler), madematik.com/drAW, Play üretimi 15 (0.0.15, %100, incelemede),
  Projelerim SQL'i masaüstünde (`madematik_projelerim_indirmeler_2026-12-28_drAW-0.0.15.sql`; 4 kayıt 0.0.14 → 0.0.15).
  USB'deki yerel derleme `drAW_0.0.14-yerel_amd64.deb` yerine resmî `drAW_0.0.15_amd64.deb` kondu; USB'deki altı paket
  GitHub'daki `SHA256SUMS.txt` ile karşılaştırıldı, hepsi aynı.
- **Küçük oyun (2026-12-26, kullanıcı isteği; kodlanmadı, öneri):** "Şimdi bir tane küçük bir oyun ekleyebilir miyiz?
  Mesela şu block kırma oyunları gibi. Oyun da bir araç olarak eklenebilir mi mesela? Bu arada illa block kırma oyununa
  takılma. farklı küçük bir oyun da olabilir. kodlamaya geçme. öneride bulun."
  - **Nasıl eklenir:** araç çubuğunda bir "Oyun" düğmesi (az kullanılan; dar ekranda ilk ☰ menüye geçenlerden). Teknik
    olarak çizim aracı değil, tam ekran ayrı bir katman (Hakkında gibi `.modal`; Android geri tuşu kapatır): kendi tuvali,
    çizime, geri al geçmişine ve otomatik kayda dokunmaz; kapatınca çizim olduğu gibi. Kod ayrı klasörde (`src/games/`) ve
    düğmeye basınca yüklenir (açılış yavaşlamaz). İnternet yok, izin yok, reklam yok (aile kuralı); en yüksek puan cihazda.
    Görünmeyince (sekme/uygulama arka planda) duraklar. Tahtada büyük dokunma alanları, telefonda dikey ekran.
  - **Öneriler:** (1) *Çizgiyle top* — top yukarıdan düşer, öğrenci kalemle çizgiler çizip topu hedefe yönlendirir;
    drAW'ın işi çizmek, oyun da çizimle oynanır; bölümler, yıldız. (2) *Sayı bloklu blok kırma* — raket ve top
    türünün sade bir örneği; bloklarda sayılar, üstte bir görev ("3'ün katlarını kır"), yanlış bloğa vurmak puan
    götürür. (3) *Koordinat avı* — düzlemde bir nokta belirir, öğrenci verilen (x, y)'ye dokunur ya da noktanın
    koordinatını seçer; süreli; tahtada iki takım. (4) *Düzgün çember* — elle çember çiz, Sihirli Kalem'in tanıyıcısı ne
    kadar düzgün olduğunu yüzdeyle söyler; en küçük iş, sınıfta eğlenceli. (5) *Sayı balonları* — yükselen balonlarda
    sayılar, kurala uyanları patlat.
  - **Önerim:** önce (4) Düzgün çember (yarım gün, mevcut tanıyıcı; oyun katmanının iskeletini de kurar), sonra (1)
    Çizgiyle top ya da (2) Sayı bloklu blok kırma.
  - **Çizgiyle top ayrıntısı (kullanıcı: "çizgiyle topu biraz dha açıkla", 2026-12-26):** ekranda çıkış (top buradan
    düşer), hedef (sepet) ve toplanacak yıldızlar; sonraki bölümlerde duvarlar, çizilemez alanlar, iki top. Çizim
    aşamasında parmak/kalemle çizgi çizilir (sınırlı mürekkep çubuğu), ▶ ile top bırakılır: yerçekimi, çizgilerde
    sekme/yuvarlanma; hedefe girerse bölüm biter, yıldız mürekkep ve toplanan yıldızlardan. Tekrar: çizgiler kalır, top
    başa döner; son çizgiyi geri al, temizle. Çizgiler sabit (düşmez), öngörülebilir. Fizik basit ve kendimiz: top ile
    çizgi parçaları, sabit adım (ör. 120 Hz, ara adımlarla ince çizgiden geçmez); çizim Douglas–Peucker ile
    sadeleşir. Bölümler sabit sanal alanda (öneri 1:1 kare; tahtada yükseklik, telefonda dikey genişlik dolar), her
    ekranda aynı zorluk. İlk sürüm ~12 elle hazırlanmış bölüm, ilerleme cihazda. Tahminen 1,5–2 gün. Sonraya: eğim
    bölümleri (yalnız düz çizgi, açısı yazılır; kareli zeminde ızgaraya oturan çizgi), öğretmenin bölüm hazırlaması.
  - **Çizgiyle Top kodlandı (2026-12-26); kullanıcı telefonda denedi ("denedim sorun yok"), `main`'e alındı, 0.0.14'te yayında (2026-12-26).**
    Kullanıcı: "mürekkep sınırı olsun, 12 bölümle yerelde kodla. ancak gerekirse drAW u şu ana geri döndürebilmemiz için
    tedbirleri de al." ve "değişiklik yerelde kalsın. benden onay almadan yayınlama".
    - **Geri dönüş:** oyundan önceki hâl yerel `oyun-oncesi` etiketinde (c31a9eb; gönderilmedi). Oyun ayrı dalda geliştirildi,
      sonra `main`'e alındı (dal silindi). Kaldırmak gerekirse: "Çizgiyle Top" düğmesi ve `src/games/` silinir. Oyun kodu yalnız
      `src/games/ballgame/` klasöründe; drAW'a tek bağlantısı `src/ui/ToolbarPanel.ts`'deki "Çizgiyle Top" düğmesi.
    - **Ne var:** araç çubuğunda yakınlaştırmanın solunda "Çizgiyle Top" düğmesi (dar ekranda ☰ menüde, yakınlaştırma
      satırlarından sonra). Tam ekran katman; çizime, geri al geçmişine ve otomatik kayda dokunmaz; Esc ve Android geri tuşu
      kapatır; düğmeye basınca yüklenen ayrı parça (~15 kB). 12 bölüm (duvarlar, çizilemez kırmızı alanlar), her bölümde
      sınırlı mürekkep çubuğu ve 3 yıldız; ▶ topu bırakır, ■ durdurur; Tekrar'da çizgiler kalır; son çizgiyi geri al,
      temizle; Ctrl+Z son çizgiyi, Boşluk ▶'yi çalıştırır. Bölüm kazanılınca sonraki açılır; ilerleme cihazda
      (`draw:ballgame`).
    - **Denendi:** her bölüm çizgisiz kaybediliyor ve örnek çözümle mürekkep içinde ★3 kazanılıyor
      (`tests/ball-game.test.cjs`); Chromium'da masaüstü (fare), telefon boyutu (dokunma) ve tahta kipi (`?tahta=1`).
      Telefonda deneme APK'sıyla gerçek dokunuşla (2026-12-26): 12 bölüm ★3; Bölümler paneli ✕, geri tuşu ve dışarı
      dokunma ile kapanıyor; mürekkep sınırı, yasak alan, Tekrar, kart açıkken geri al / ▶; arka planda top duruyor;
      çizim bozulmuyor. Gerçek tahtada henüz denenmedi.
    - **Telefon denemesinden sonra (2026-12-26, kullanıcı):** "bölümler ekranını açtım telde. kapatamayınca geri tuşuna
      basmak zorunda kaldım" → panelde ✕; "eğer bölümler paneli açıksa telefonda geri işlemi de bölümler panelini
      kapatsın" → geri tuşu önce paneli kapatır; "tekrar butonu çıkınca arkadaki butonlara basılabilmesi normal mi?" →
      Bölümler ve Kapat kart açıkken de çalışır, geri al / temizle / ▶ önce kartı kapatıp topu başa alır; simge: "top
      kırmızı mavi çizgi ve yeşil sepet olsun ki oyunla tutarlı olsun". Ayrıca: 7. ve 8. bölüm gerçek parmakla fazla
      hassastı (8. bölüm 1 birim farkla kaybediliyordu) — 8. bölümün sepeti sol kenara alındı, örnek çözümler ±10 birim
      sapmaya dayanıklı seçildi; düşen top artık çerçevenin dışına çizilmiyor.
    - **Yasak bölge (kırmızı taralı alan):** içine çizgi çizilemez (çizgi kenarında durur, içinden başlanamaz); top
      içinden serbestçe geçer. Kolay yolu kapatıp başka bir yol buldurmak için.
    - Karar bekleyen: `main`'e alınsın mı, tahtada görünsün mü (ders sırasında kapatılabilsin mi), drAW2D/drAW3D'ye
      de gelsin mi, diğer oyun önerileri.
- **Elle çizilen şekli düzeltme (2026-12-24, kullanıcı isteği). Sihirli Kalem olarak kodlandı (2026-12-25), yalnız yerelde.** Kullanıcı: "drAW a otomatik şekil
  çizme/düzeltme özelliğini nasıl ekleyebiliriz? Mesela elle çember çizdiğimde çemberi düzeltecek, üçgen çizdiğimde üçgeni
  düzeltecek vb. kodlama yapma sadece öneride bulun."
  - **Nasıl açılır (öneri):** kalem grubuna üçüncü seçenek "Şekil Kalemi" (Normal Kalem, Fosforlu Kalem yanında). Yalnız
    bu kalemle çizilen çizgi bırakılınca tanınır; normal kalemle yazılan yazı ve rakamlar asla şekle dönmez. Seçenek:
    ek olarak normal kalemde "sonunda bekle" hareketi (kalemi kaldırmadan ~0,6 sn durunca düzelir; Apple Notlar gibi);
    tahtada yanlışlıkla tetiklenebileceği için önce tahtada denenmeli.
  - **Tanınacaklar:** düz çizgi (yataya/dikeye/45°'ye birkaç derece yakınsa oraya oturur), çember (eksenleri yakınsa) ve
    elips, üçgen (dik açıya yakın köşe 90°'ye oturur), dikdörtgen ve kare (eksenlere yakınsa düz durur), istenirse beşgen
    ve altıgen. Tanınamayan çizgi olduğu gibi kalır.
  - **Yöntem:** yapay zekâ/model yok, geometri: kapalı mı (uç noktalar yakın mı), köşe bulma (Douglas–Peucker /
    ShortStraw), çembere en küçük kareler uydurma, her aday için sapma oranı; en iyi ve eşiği geçen seçilir. Telefon ve
    tahtada anlık çalışır, çevrimdışı.
  - **Sonuç:** Şekiller aracının ürettiği şekil çizgisinin aynısı (aynı renk ve kalınlık); seçme, taşıma, boyutlandırma,
    silgi bugünkü şekiller gibi. Geri al bir kez: elle çizilmiş hâli geri gelir; bir daha: çizgi silinir.
  - **Sonra (isteğe bağlı):** kareli zemin açıkken çember merkezini ve köşeleri kare köşelerine yapıştırma; ok tanıma.
  - **Kullanıcı kararı bekleyenler:** açılış yolu (Şekil Kalemi / sonunda bekle / ikisi), hangi şekiller, ızgaraya yapıştırma.
  - **Sihirli Kalem (2026-12-25, kullanıcı; kodlanmadı):** "kalem paletine fosforlu kalemden önce bir tane sihirli kalem
    (daha önce konuştuğumuz, şekilleri otomatik düzeltme olayı için) eklesek sorun olur mu? kodlamaya geçme." → Açılış yolu
    "Şekil Kalemi" önerisi, adı **Sihirli Kalem**; sıra Normal Kalem, Sihirli Kalem, Fosforlu Kalem. Kalem paleti seçili
    kalemi gizlediği için palette artık iki kalem görünür.
  - **Kararlar ve uygulama (2026-12-25; kullanıcı: "önerilerin uygun, uygula yerelde kalsın"; "dik üçgen tanınacak
    mı?" → evet):** ilk aşamada düz çizgi, çember/elips, üçgen (dik üçgen dahil), dikdörtgen/kare; ızgaraya yapıştırma
    yok; "sonunda bekle" hareketi yok. `src/tools/MagicPenTool.ts` (`PenTool`'un `strokeFinished` kancası),
    `src/shapes/ShapeRecognizer.ts`. Ayrıntılar: kapanışta başlangıcı geçen çizgi kesilir; eğik dörtgen düzeltilmiş
    dörtgen olarak kalır (eksenlere yakınsa dikdörtgen, oranı %10'a kadar kareyse kare); elips eksenlere paralel
    (eğik elips eksenlere oturur); ekranda 24 pikselden küçük çizim şekle dönmez. Simge: kalem + parıltı; imleç: mor
    uçlu kalem + yıldız. Denendi: `npm test` (Node 342, Playwright 10; yeni `tests/shape-recognizer.test.cjs`, her
    şekil 40 tohumla), 100 tohumluk ölçümde hepsi doğru; yerel Electron'da gerçek fare olaylarıyla sekiz çizim (çember,
    elips, üçgen, dik üçgen, dikdörtgen, kare, çizgi, S eğrisi) ve geri al. Kullanıcı denedi: "sihirli kalem de tamam"
    (2026-12-25). Bekleyen: tahtada parmakla deneme (titrek çizgide eşikler).
  - **Sihirli Kalem'le ok (2026-12-26, kullanıcı isteği; 0.0.14'te yayında):** "drAW da sihirli kaleme oku nasıl ekleyebiliriz?
    kodlama yapma." / "en önemlisi de okun uçlarını nasıl yapabiliriz?" Öneri:
    - **Nasıl çizilir:** (a) önce düz çizgi (Sihirli Kalem düzeltir), sonra ucuna küçük bir "V": V'nin köşesi çizginin bir
      ucuna yakınsa (ekranda ~24 px) ve çizgiye doğru açılıyorsa elle çizilen V kalkar, o uca düzgün ok ucu gelir; iki
      uca V → çift yönlü ok. (b) Tek çizimde: çizginin sonunda kalemi kaldırmadan geri kısa bir kanca (tek kanat) → tam
      ok ucu. V yalnız Sihirli Kalem çizgilerine bağlanır; yakında çizgi yoksa V olduğu gibi kalır. Bir geri alma elle
      çizileni geri getirir.
    - **Uç görünüşü, seçenek 1 (önerilen) — açık uç:** iki kanat, çizgiyle aynı kalınlıkta; gövdeyle tek çizgi (başlangıç →
      uç → kanat 1 → uç → kanat 2), tek nesne olarak seçilir/silinir. Kayıt biçimi değişmez, eski sürümler de görür.
      Ölçü eksen oklarındaki gibi: uç boyu ~3,5 × kalınlık (ekranda en az ~14 px, en çok çizginin üçte biri), kanat
      açısı ~±28°.
    - **Seçenek 2 — dolu üçgen uç** (koordinat eksenlerindeki gibi): ders kitabı görünüşü, eksenlerle aynı; ama şekil
      çizgisi yalnız çizgi çizer, dolu uç için çizgiye yeni bir alan (ör. hangi uçta ok var) ve çizicide dolgu gerekir:
      kayıt biçimi değişir (onay gerekir), 0.0.13 ve öncesi okun ucunu göstermez.
    - Sonraya: eğri ok (yay + uç), kesikli ok.
    - Karar bekleyen: uç görünüşü (açık / dolu), çizim yolları (a ve b), çift yönlü ok.
    - **Kullanıcı (2026-12-26):** "koordinat eksenlerindeki gibi olsun ok uçları." / "ok çizimi v ile daha iyi. ancak şöyle
      nasıl olur? önce bir çizgi çizilir. çizgi düzelir. çizginin ucuna çift tıklanınca o uca ok ucu eklenir. ok ucu
      varken tekrar çift tıklanınca ok ucu kalkar? kodlama yapma." Karar: **dolu üçgen uç** (seçenek 2). Öneri (çift dokunuş):
      - Sihirli Kalem seçiliyken bir şekil çizgisinin (Sihirli Kalem çizgisi; eski Çizgi aracının çizgileri de) ucuna
        (ekranda ~24 px, tahtada ~36 px) çift dokunma/tıklama o uçta oku açar ya da kapatır; iki uç ayrı ayrı → çift yönlü
        ok. Her açma/kapama bir geri alma adımı. Çizginin ortasına çift dokunuş bir şey yapmaz.
      - Çakışma: Sihirli Kalem'le tek dokunuş bugün nokta koyar. Çizgi ucuna yakın dokunuşta nokta hemen konmaz, ~350 ms
        ikinci dokunuş beklenir; gelmezse nokta konur, gelirse nokta konmaz ve ok değişir. Uzakta davranış aynı.
      - Görünüş: eksen okları gibi dolu üçgen, çizgi ucun içinde biter (uç sivri). Boy kalınlıkla orantılı (öneri:
        ~12 px + 3 × kalınlık, yarı genişlik boyun ~0,4'ü), en çok çizginin üçte biri.
      - Kayıt: şekil çizgisine isteğe bağlı iki alan (başta ok, sonda ok), yalnız varsa yazılır; 0.0.13 ve öncesi çizgiyi
        oksuz gösterir, o sürümde yeniden kaydedilirse uçlar kaybolur (eksenlerdeki gibi). Seçim çerçevesi ve silgiler
        ucu da kapsar; küçük resimler de gösterir.
      - Bilinmesi zor bir hareket: kullanıcıya duyurmak için Play sürüm notu; istenirse ilk Sihirli Kalem çizgisinde bir
        kez kısa ipucu.
      - Açık sorular: yalnız Sihirli Kalem seçiliyken mi (önerilen), Seç ve Taşı'da da mı; V çizimi de kalsın mı.
    - **Çakışma incelemesi (2026-12-26, kullanıcı: "ok ucu için çift tıklama eklenirse başka hareketlerle karışabilir mi?"):**
      tuvalde bugün çift dokunuş işi yok (drAW düğmesi ve masaüstü başlık çubuğu tuvalin dışında); tarayıcının çift
      dokunuşla yakınlaştırması tuvalde kapalı (`touch-action: none`); iki parmak hareketi sayılmaz; açık palet/menüde ilk
      dokunuş yalnız kapatır. Riskler: (1) çizgi uçlarına nokta koymak (A, B noktaları) — tek nokta ~0,35 sn gecikir, aynı
      yere iki kez dokunup noktayı kalınlaştırmak ok yapar; (2) uca yakın ":", "i", "ü", "÷" gibi hızlı iki nokta; (3)
      tahtada tek dokunuşun iki kez bildirilmesi. Önlemler: iki dokunuş birbirine çok yakın (~8 px), arada en az ~60 ms,
      parmak/kalem kımıldamamış; geri al. Daha güvenli seçenek: Seç ve Taşı ile tek çizgi seçilince eksenlerdeki gibi
      seçenek düğmeleri ("Başta ok", "Sonda ok"); hiçbir hareketle karışmaz ve görünür. İkisi birlikte de olabilir.
    - **Karar (kullanıcı, 2026-12-26):** "ok uçları için hem düğmeler olsun hem de çift dokunuş. not al kodlamaya geçme."
      Düğmeler (Seç ve Taşı ile tek şekil çizgisi seçilince "Başta ok" / "Sonda ok") + çift dokunuş (yukarıdaki önlemlerle).
    - **İpucu (kullanıcı, 2026-12-26: "ok çiziminde ilk Sihirli Kalem çizgisinde bir kez kısa bir ipucu da gösterelim."):**
      Sihirli Kalem ilk kez bir çizgi tanıyınca bir kez, birkaç saniyelik kısa not (fotoğraf bağı notu gibi, `.link-notice`
      benzeri; öneri metin: "İpucu: Çizginin ucuna çift dokunun, o uca ok ucu gelir."). Gösterildiği cihaza kaydedilir
      (ör. `draw:magic-arrow-hint`), bir daha çıkmaz.
    - **Uygulandı (yerelde, 2026-12-26; kullanıcı: "yerelde deneyelim önce"):** `Stroke` ok bayrakları (`arrowStart`,
      `arrowEnd`; kayıtta yalnız açıkken), `shapes/ArrowHead.ts` (ölçüler yukarıdaki gibi; çizici, seçim kutusu, iki silgi
      ve küçük resimler aynı hesabı kullanır), Seç ve Taşı'da tek şekil çizgisi seçilince iki düğme (simge o ucun yönüne
      döner; geri alınır), Sihirli Kalem'le uca çift dokunuş (uca yakın tek dokunuşun noktası 350 ms bekler; 8 px, en az
      60 ms; bekleyen dokunuş geri al/yinele/yeni çizimde düşer), ilk tanınan çizgide bir kez ipucu (`.hint-notice`,
      üstte ortada, 6 sn). Denendi: `npm test` (yeni `tests/magic-pen-arrows.test.cjs`), telefonda Chrome'da gerçek
      dokunuşla (yerel Vite; deneme APK'sını MIUI "USB üzerinden yükle" onayı olmadan kurmadı): çift dokunuşla iki uç,
      uca tek dokunuşta gecikmeli nokta, ortada iki nokta, düğmeyle ok + geri al, ipucu.
    - **Bulunan hata (2026-12-26, telefonda):** dokunmatikte kalemle tek dokunuş görünmüyordu (basma ve kaldırma aynı yerde
      iki nokta, Chrome sıfır boylu çizgiyi çizmiyor). Düzeltildi: bütün noktaları aynı yerde olan çizgi dolu nokta
      çizilir (normal, sihirli ve fosforlu kalem).
  - **Kareli zeminde çizgi oklu gelsin (2026-12-26, kullanıcı sorusu; 0.0.14'te yayında):** "eğer kareli zemin açık ise sihirli
    kalem ile çizgi çizildiğinde çizginin çiziminin bittiği taraftaki ok çizilmiş olarak eklenebilir mi?" İnceleme:
    olur; tanınan çizginin uçları çizim sırasını korur (ızgaraya oturunca da), "sonda ok" bitiş ucudur. Izgara bilgisi
    zaten var (`MagicPenTool.gridAt`). Dikkat: ızgarada çizilen her çizgi oklu olur (kenar, doğru parçası, grafik
    parçası); oku kaldırmak uca çift dokunuş ya da düğme ister. Öneri: ok ayrı bir geri alma adımı olsun (ilk geri al
    yalnız oku kaldırır, ikincisi elle çizileni getirir); ipucu metni "ok ucunu kaldırmak için ucuna çift dokunun" gibi
    güncellensin. Karar bekleyen: hangi ızgara (sayfanın Kareli kılavuzu, düzlemin ızgarası ya da ikisi), geri alma adımı.
    - **Karar (kullanıcı, 2026-12-26):** "tamam kodla" — öneriler kabul: iki ızgarada da (oturtma yapılan her yerde), ok ayrı
      geri alma adımı, ipucu: "İpucu: Ok ucu eklemek ya da kaldırmak için çizginin ucuna çift dokunun."
    - **Uygulandı (yerelde, 2026-12-26):** `MagicPenTool.strokeFinished`. Denendi: `npm test`; telefonda Chrome'da Kareli
      kılavuzla üç çizgi (soldan sağa, sağdan sola, yatay) bittiği uçta oklu geldi; bir geri al yalnız oku kaldırdı.
  - **Çember merkezi ve diklik sembolü şekille birlikte (2026-12-26, kullanıcı isteği; 0.0.14'te yayında):** "çemberi taşırken
    merkezi ile beraber seçmem gerekiyor merkezinde taşınması için. çemberi seçince merkezi de otomatik seçilsin ve
    çemberle birlikte hareket etsin merkez. aynı şekilde dik üçgenin köşesindeki diklik sembolü de üçgenle beraber
    seçilmeli ve hareket etmeli. Sorun olur mu? kodlamaya geçme kontrol et sadece." İnceleme: bugün merkez noktası,
    diklik sembolü ve ortasındaki nokta ayrı şekil çizgileri, aralarında bağ yok; Seç ve Taşı tek tıklamada yalnız
    dokunulanı seçer. Öneri (kayıt biçimi değişmez):
    - Eşleri tanıma: Sihirli Kalem eşleri sayfada şeklin hemen arkasına koyar ve taşıma sırayı değiştirmez. Seçilen şekil
      çizgisinin hemen arkasındaki, şekle geometriyle uyan şekil çizgileri onun eşidir: çemberde tam merkezdeki tek
      noktalı şekil çizgisi; üçgende iki ucu aynı köşeden çıkan iki kenarın üstünde olan 3 noktalı sembol ve iki ucunun
      ortasındaki nokta. Taşıma, orantılı büyütme ve kenardan esnetme bu ilişkileri bozmaz; geri al da bozmaz. Dünkü
      çizimlerde de çalışır, eski sürümleri etkilemez. Eş merkezli çemberlerde her çember yalnız kendi noktasını alır
      (aynı yerde iki nokta olsa da sıraya bakılır). Elle konan noktalar (şekil çizgisi değil) hiç eşlenmez.
    - Seçim: şekle dokununca eşleri de seçilir; noktaya ya da sembole dokununca şekil de seçilir; seçim dikdörtgeni
      birini yakalarsa hepsi. Sil (×) hepsini siler.
    - Karar bekleyen: (1) silgiler de birlikte silsin mi (öneri: evet; çember silinince merkez noktası ortada kalmasın);
      (2) noktaya dokununca çember de seçilsin mi (öneri: evet).
    - Bilinen sınır: büyütünce sembolün boyu da üçgenle büyür/küçülür; eğik dik üçgeni kenardan esnetince açı 90° olmaktan
      çıkar, sembol yerinde kalır (bugün de böyle).
    - **Kararlar (kullanıcı, 2026-12-26):** "ikisi de evet olsun, yerelde uygula" — silgiler de birlikte siler; noktaya ya
      da sembole dokununca şekil de seçilir.
    - **Uygulandı (yerelde, 2026-12-26):** `shapes/ShapeCompanions.ts` (`shapeGroup`, `expandShapeGroups`); Seç ve Taşı
      (dokunma, ek seçim/çıkarma, seçim dikdörtgeni), Sil (×), Çizgi Silgi ve Normal Silgi grupla çalışır. Denendi: `npm
      test` (yeni `tests/shape-companions.test.cjs`: eş merkezli çemberler, esnetme sonrası, elle konan nokta eşlenmez);
      telefonda Chrome'da gerçek dokunuşla çembere dokununca merkez de seçildi, kenardan sürükleyince birlikte taşındı;
      sembolün noktasına dokununca üçgen, sembol ve nokta seçildi, birlikte taşındı; Çizgi Silgi çemberi merkeziyle sildi.
  - **Koordinat düzlemi üzerinde birim kare köşelerine oturtma (2026-12-26, kullanıcı isteği; 0.0.14'te yayında):** "koordinat
    düzlemi üzerine çizilen çizgiyi koordinat düzleminin kareli zeminine oturtabilir miyiz? yani tam birim karelerin
    köşelerine?" Öneri:
    - Sihirli Kalem şekli bir koordinat düzleminin çerçevesi içinde tanırsa köşeler o düzlemin ızgara noktalarına
      (başlangıç + tam birim; düzlemin kendi birimi, telefonda 40 ya da 30 da olabilir) oturur: çizginin iki ucu, üçgenin ve
      dikdörtgenin köşeleri. Çember: merkez ızgara noktasına, yarıçap yakınsa tam birime. Çizgilerdeki 45° yaslama bu
      durumda yapılmaz (ızgara noktası zaten kesin; eğim 1/2, 2/3 gibi olur). Dik açı ve diklik sembolü oturtmadan sonra
      yalnız tam 90° ise.
    - Ne zaman: şeklin tamamı (çerçeve kutusu) bir düzlemin içindeyse; düzlem dışında bugünkü gibi. Önerim her köşeyi en
      yakın ızgara noktasına oturtmak (öngörülebilir; en uzak ızgara noktası ~0,7 birim); seçenek: yalnız yakınsa (≤ ~0,3
      birim).
    - **Kararlar (kullanıcı, 2026-12-26):** "1) köşeler her zaman otursun. 2) evet tek dokunuşla konan noktalar da
      otursun. 3) kareli klavuza da otursun evet." Yani her köşe en yakın ızgara noktasına; Sihirli Kalem'le tek dokunuşla
      konan nokta da; sayfanın Kareli kılavuzu açıkken düzlem dışında da 50 px karelerin köşelerine (aynı kurallar).
    - **Kullanıcı (2026-12-26): "eğer kareli zemin açıksa."** Yalnız düzlemin kendi ızgarası (Izgara seçeneği) açıkken
      oturur; ızgara kapalıysa bugünkü gibi (köşeler serbest). Eksenler gizli (yalnız ızgara) iken de çalışır. Bir geri
      alma elle çizileni getirir (bugünkü gibi). Sayfanın Kareli kılavuzu: evet (yukarıdaki kararlar); düzlemin içinde
      düzlemin ızgarası önce gelir (ızgarası kapalı düzlemin içinde Kareli kılavuz açıksa 50 px karelere; kullanıcı
      onayladı, 2026-12-26: "tamam öyle olsun").
    - Sınır: çizgi düzleme bağlanmaz; düzlem sonra taşınırsa çizgi yerinde kalır (ileride gruplama).
    - Ek öneri: düzlem üzerinde Sihirli Kalem'le tek dokunuşla konan nokta da ızgara noktasına otursun (A(2, 3) gibi
      noktalar için).
    - **Uygulandı (yerelde, 2026-12-26):** `ShapeRecognizer` `grid` seçeneği (`snapToGrid`); Sihirli Kalem şeklin
      çerçevesinin ortasına (noktada dokunulan yere) göre ızgarayı seçer: içinde olduğu düzlemin ızgarası açıksa o
      düzlemin noktaları, değilse Kareli kılavuz açıksa 50 px, yoksa oturtma yok. Elipste de merkez ve yarı eksenler
      oturur. Oturan nokta tek geri alma adımı. Denendi: `npm test`; telefonda Chrome'da Kareli kılavuzla eğik çizgi,
      dik üçgen (sembollü), nokta; birimi 40 olan düzlemde çizgi O'dan (3, 2)'ye, çember merkezi (−1, −3) yarıçap 2,
      nokta (2, −3).
  - **Şekil araçlarını kaldırma (2026-12-25, kullanıcı isteği; kodlanmadı):** "şimdi sihirli kalemimiz olduğu için
    çizgi, dikdörtgen, çember, üçgen araçlarını kaldıralım. Onların yerinde sadece koordinat eksenleri (Aslında
    Koordinat Düzlemi olmalı ismi) aracı kalsın tek başına. Eğer bu şekil araçlarını kaldırırsak ileride geri
    döndürebilir miyiz? Kodlama yapma." Anlaşılan: Şekil grubu tek düğme "Koordinat Düzlemi" olur (paletsiz); Çizgi,
    Dikdörtgen, Çember, Üçgen kalkar; kayıtlı çizimlerdeki şekiller olduğu gibi kalır, kayıt biçimi (`axes`) değişmez.
    Geri dönüş: kaldırma tek commit olursa `git revert` ile.
    **Uygulandı (yerelde, 2026-12-25; kullanıcı: "evet uygula, yerelde kalsın"):** tek commit; `ShapesTool` yerine
    `CoordinatePlaneTool` (yalnız düzlem), `ShapeFactory.ts` ve dört şekil simgesi silindi, Şekil grubu ve paleti
    kalktı, çubukta paletsiz "Koordinat Düzlemi" düğmesi (☰ menüsünde de bu adla). Tahtadaki şekil kalınlığı denetimi
    (`storage-ui`) Sihirli Kalem'e taşındı. Yayın ancak Sihirli Kalem tahtada denendikten sonra; sorun çıkarsa bu commit
    geri alınır. **Kullanıcı kararı (2026-12-25):** tahta denemesi beklenmeden 0.0.13'te yayınlandı ("Şimdi yayınla");
    tahtada parmakla deneme hâlâ bekliyor, sorun çıkarsa düzeltme sürümü. Denendi: `npm test` (Node 342, Playwright 10), yerel Electron.
- **Yayın öncesi telefon ve Chrome denemesi (2026-12-25, kullanıcı isteği; yerelde, gönderilmedi).** Kullanıcı: "bir yerde
  yayınlamadan önce telefonum bağlı. hem telefonda hem de chrome tarayıcıda dene. Gerekli testleri yap." / "daha sonra rapor
  ver yayınlamaya geçme." / "testler sırasında hata çıkarsa bana sormadan düzelt. raporda bildirirsin." Telefon: Xiaomi
  2201116TG, Android 13, Chrome (392 px) ve hata ayıklama imzalı deneme APK'sı (`com.madematik.draw.deneme`, Play
  sürümünün yanına kurulur, Play'deki uygulamaya ve çizimlerine dokunmaz; yayın anahtarı kullanılmadı). Denemede çıkan ve
  istenenler:
  - **O sol/alt kenarda tutucu büyüyordu** (kullanıcı bildirdi): `getBounds` sol ve alt payı O'nun yerine göre
    değiştiriyordu; artık pay sabit (`NEGATIVE_ROOM`). Commit 49d2a72.
  - **Telefonda düğmeler iç içe, ikinci renk rozeti sıkışık** (kullanıcı bildirdi): 480 px altında aralık ekrana göre
    3–6 px, drAW yazısı 16/15 px, rozet 16 px. **Açık ☰ menüsünün üstüne çizimler paneli oku biniyordu** (denemede
    bulundu): açık menü/palet z-index 35. Commit 4577f76.
  - **Telefonda koordinat düzlemi daha küçük** (kullanıcı: "telefonda koordinat düzlemini daha küçük ekleyebiliriz ve x ile
    y ekseni sayıları ekran genişliğine göre daha az olabilir. x ile y de farklı olabilir yani."): dokunarak yerleşen
    düzlem görünür alana kaydırılır; 5 birim sığmazsa her yarı eksen sığdığı kadar, birim 40'a, 30'a iner. 392 px
    telefonda birim 40, x −3…4, y −5…5. Commit 1a28ec8.
  - **Panel oku yerinde kalır** (kullanıcı: "çizim paneli okunu panelin üstüne mi alsak?"; öneri: tahtada üst kenar zor
    erişilir, sağ üstte fotoğraf etiketi var, menü çakışması z-index ile çözüldü; kullanıcı: "tamam").
  - **Yatay hipotenüslü dik üçgen** (kullanıcı: "hipotenüs yatayda kalacak şekildeki dik üçgenleri de denemeye çalış"):
    dik açı düzeltilince yataya yakın kenar düzeltilmiyordu; artık Thales düzeltmesinden önce hipotenüs yataya (ya da
    dikeye) oturur. 100 tohumluk ölçüm (45°, 30°, 60°, 20° dik kenarlar): önce 0–2/100, sonra 100/100 yatay.
  - **Diklik sembolü** (kullanıcı: "bu dik üçgenlerin köşelerine diklik sembolü de ekleyelim." / "diklik sembolü de üçgenin
    çizildiği kalınlıktan daha ince olsun. böyle baya kalın oldu diklik sembolü." / "diklik sembolünün ortasında da nokta
    olmalı. küçük bir tane"): dik köşede küçük kare (kenarı kısa dik kenarın %18'i, en çok ekranda 24 px), üçgenin yarı
    kalınlığında (en az 2) ayrı şekil çizgisi, ortasında çember merkeziyle aynı boyda nokta; üçgenle aynı geri alma
    adımında, kayıt biçimi değişmez. İlk sürümde sembol üçgenle aynı çizgiydi ve aynı kalınlıktaydı.
  - **Çember merkez noktası** (kullanıcı: "çemberlere de merkez noktası eklesek Sorun olur mu?" / "merkez noktası çemberin
    çizildiği boyuttan daha küçük boyutta olabilir."): yalnız çemberde (elipste yok), çember çizgisinin 0,75'i (en az 3)
    çaplı ayrı nokta; çemberle aynı geri alma adımında. Kullanıcı ilk denemede noktayı göremedi: şekil çizici tek noktalı
    çizgiyi boyamıyordu (yalnız `moveTo`'lu yol); artık dolu daire (`StrokeRenderer`, testli). APK'da gerçek dokunuşla
    denendi (eksenlere oturan, yatay hipotenüslü ve küçük dik üçgen, çember, elips).
  - **İkinci renk düğmesinde dolu kare** (kullanıcı: "ikinci renk düğmesinin içine renk çember yerine birincil renk
    düğmesindeki gibi oturabilir mi?" / "ikincil renk butonu?"): daire yerine birincil renk gibi düğmeyi dolduran yuvarlak
    köşeli renk (düğme − 9 px, 6 px köşe); telefonda 28 px şeritte 20 × 32 px (400 px altı) / 20 × 36 px.
  - **Sayılar düğmesinin simgesi** (kullanıcı: "bu eksen sayılarını göster ikonu kötü oldu biraz. Bunun yerine 1  2 yapabilir
    misin ikonu." / "bir tık daha büyük puntoyla."): aralıklı, kutuyu dolduran "1  2" (rakamlar 16/24 boy).
  - **Panel oku** kararı yukarıda; **masaüstü Chrome** (google-chrome, ayrı profil): 1920 px (menü yok, 18 öğe), 760 px
    öykünme (☰: Önceki/Sonraki Çizim, Kılavuz, Uzaklaştır/Sıfırla/Yakınlaştır, Hakkında), tahta `?tahta=1` 1920 px,
    360 px telefon öykünmesi (dokunma); fareyle Sihirli Kalem (çember + merkez, yatay hipotenüslü ve eksenlere oturan dik
    üçgen + sembol, kare), düzlem yerleştirme. APK'da ayrıca Android geri tuşu (menü, Hakkında, seçim) ve 823 px'te düzlem.
  - Kullanıcı deneme APK'sında denedi: "denedim sorun yok" (2026-12-25); deneme uygulaması telefondan kaldırıldı.
  - **Yayın 0.0.13 (2026-12-25, kullanıcı: "github'a gönder, yeni sürümü her yerde yayınla" / "incelemeye de gönder play
    için."):** GitHub sürümü, madematik.com/drAW, Projelerim SQL'i, Play üretimi. Play tam açıklaması Sihirli Kalem ve
    Koordinat Düzlemi'ne göre güncellendi (`docs/play/magaza.md`).
- **Kalınlık paleti olduğu gibi kalır (2026-12-25, kullanıcı kararı):** öteki paletler seçili seçeneği gizler; kalınlıkta
  seçili kalınlık işaretli görünmeye devam eder ("biraz daha kalın/ince" seçimi için). Ekran Alıntısı paletinde
  gizlenecek seçili seçenek yok.
- **Koordinat eksenleri aracı (2026-12-24, kullanıcı isteği). Kodlandı (2026-12-25), yalnız yerelde (kullanıcı: "yerelde kalsın değişiklikler"); GitHub'a gönderilmedi, sürüm yok.** Kullanıcı: "drAW da bir de koordinat
  eksenleri çizme aracı gibi bir şey daha lazım. O araç sayesinde koordinat eksenleri hazır gelecek."
  - **Yer (öneri):** Şekiller grubuna "Koordinat Eksenleri". Tuvale dokununca o noktada başlangıçlı hazır eksen takımı
    gelir; sürükleyerek çizilirse sürüklenen alanı doldurur.
  - **İçerik:** okları olan x ve y eksenleri, "x", "y", "O" yazıları, birim çentikleri ve sayılar (…−2, −1, 1, 2…). Birim
    kareli zeminin karesiyle aynı (50 birim) ve kareli zemin açıkken başlangıç kare köşesine oturur, eksenler zeminin
    çizgileriyle çakışır. Seçenekler: dört bölge / yalnız I. bölge (fizik grafikleri için), sayılar açık/kapalı.
  - **Nesne olarak:** tek parça seçilir, taşınır ve silinir; kenar tutamaçları eksen uzunluğunu değiştirir, sayılar ve
    çizgi kalınlığı büyüyüp küçülmez. Bunun için çizime yeni bir nesne türü eklenir: `.drw` biçimine yeni bir alan girer,
    eski sürümler bu nesneyi göstermez (kullanıcı verisi biçimi: onay gerekir). Seçenek: eksenleri çizgi + metinlerden
    oluşturmak (biçim değişmez ama parçalar ayrı ayrı seçilir, boyutlandırınca sayılar bozulur; önerilmez).
  - drAW2D'nin eksen çizimi (ok, çentik, sayı yerleşimi) görünüş için örnek alınabilir.
  - **Kullanıcı kararları (2026-12-25):** (1) yeni nesne türü; (2) dokununca dört bölge, her yöne 5 birim; "bu bölge
    seçimini yerelde kaydedebilir miyiz? Kullanıcı en son ne seçtiyse o seçenek seçili gelse nasıl olur?"; (3) hep koyu
    gri, kendi ızgarası daha açık gri; (4) sayılar ilk kullanımda kapalı, sonra son seçim; (5) kendi ızgarası olsun,
    köşeden orantılı büyüsün.
  - **Uygulama (2026-12-25):** Şekiller grubunun beşinci seçeneği "Koordinat Eksenleri". Dokunma: başlangıç dokunulan
    kare köşesinde, her yöne 5 birim (I. bölgede yalnız sağa ve yukarı); sürükleme: sürüklenen dikdörtgeni doldurur.
    Yerleşince seçili gelir; sol üst köşesinin üstünde üç düğme: Dört Bölge / Yalnız I. Bölge, Sayılar, Izgara (her biri
    geri alınabilir; son seçim bu cihaza kaydedilir, yeni eksenler öyle gelir; ilk kullanımda dört bölge, sayılar ve
    ızgara kapalı). Kenar tutamacı o yöndeki ekseni birim birim uzatır/kısaltır, köşe tutamacı orantılı büyütür; taşırken
    başlangıç kareye oturur. Yalnız eksen çizgisinden tutulur (içine çizilen grafik ayrı seçilir). Çizgi Silgi eksen
    çizgisine değince bütün takımı siler, Normal Silgi eksenlere dokunmaz. Eksen koyu gri (#374151), kendi ızgarası
    #e5e7eb; çizgi kalınlığı PC 2, tahta 3. Dosyada isteğe bağlı `axes` alanı (eksensiz çizimlerin kaydı değişmez;
    0.0.12 ve öncesi eksenleri göstermez, yeniden kaydederse eksenler kaybolur).
  - Denendi: tip denetimi, `npm test` (Node 329, Playwright 10; yeni `tests/coordinate-axes.test.cjs`), yerel Electron'da
    dokunarak yerleştirme, sayılar, ızgara, I. bölge (ekran görüntüleriyle). Bekleyen: kullanıcının PC ve tahta denemesi.
  - **Ek istekler (2026-12-25, kullanıcı):** "Koordinat Eksenleri butonunun simgesinden sayı işaretleri için kullandığın
    çizgileri kaldır sadece eksenler olsun simgede. Ayrıca simgedeki eksenlerin her iki ucunda da ok olsun." / "Kareli
    zemin açılışta açık gelsin." / "Koordinat eksenlerinin de her iki ucunda da ok olsun." / "bir de eksenleri göster
    gizle de olsun seçenekler arasında." Uygulandı (yerelde): simge iki ucu oklu iki eksen, çentiksiz; eksenin kendi
    ızgarası ilk kullanımda açık (sonra yine son seçim); eksenlerin iki ucunda ok (I. bölgede sol/alt uç başlangıç
    olduğu için orada ok yok; sol ve alt oktan sonra tutamaçlara çeyrek birim pay); dördüncü seçenek "Eksenler"
    (göster/gizle; gizliyken yalnız ızgara görünür, sayılar da gizlenir ve Sayılar düğmesi kapalı; eksenler ve ızgara
    birden gizlenemez: eksen gizlenince ızgara açılır, eksenler gizliyken ızgara kapanınca eksenler geri gelir; gizli
    eksenler ızgara çizgilerinden tutulur; son seçim hatırlanır; dosyada `axes: false`, alan yoksa görünür). Bölge
    düğmesinin simgesi artık I. bölge köşesi. Denendi: `npm test` (Node 331, Playwright 10), yerel Electron ekran
    görüntüleri. Not: "kareli zemin açılışta açık" eksenin kendi ızgarası olarak anlaşıldı; sayfanın kareli zemini
    (kılavuz) değişmedi, Yeni Çizim yine çizgisiz başlar.
  - **Simge düzeltmesi (yerelde, 2026-12-25; kullanıcı: "Koordinat Eksenleri simgesinde -x ile -y tarafındaki okları
    da kaldır"):** simgede ok yalnız +x (sağ) ve +y (üst) uçta; eksen çizgileri tam boy kaldı. Çizilen eksenler
    değişmedi (dört bölgede iki ucu oklu). Kullanıcı denedi: "sorun yok" (2026-12-25).
  - **Şekillerde başta (yerelde, 2026-12-25; kullanıcı: "şekillerde koordinat eksenleri aracı başta olsun. doğru çıkmasın
    yani açılışta koordinat eksenleri çıksın."):** Koordinat Eksenleri şekil grubunun ilk seçeneği; açılışta Şekil
    düğmesi onu gösterir, ilk basış eksen aracını seçer (eskiden Çizgi). Sıra: Eksenler, Çizgi, Dikdörtgen, Çember,
    Üçgen. Denendi: `npm test` (Node 333, Playwright 10), yerel Electron. Kullanıcı denedi: "hakkında ve şekiller tamam"
    (2026-12-25).
  - **Kullanıcı denemesi (2026-12-25):** "Denemeler tamam sorun yok." Kareli zemin: "sayfayı kastetmedim. kendi ızgarasını
    kastettim." (uygulandığı gibi).
  - **Başlangıcı çerçeve içinde taşıma (2026-12-25, kullanıcı isteği). Kodlandı, yalnız yerelde.** Kullanıcı: "orijin (eksenler)
    gözükürken orijini tutup eksenler penceresi içerisindeki konumunu kendim değiştirebilir miyim? Sadece öneride bulun
    değişiklik yapma."
    - Öneri: tek eksen takımı seçiliyken O'da yuvarlak mavi bir tutamaç; sürükleyince O birim birim kayar, dış çerçeve
      (ızgara dikdörtgeni) yerinde kalır: sol + sağ ve yukarı + aşağı toplamı değişmez (5/5 → 2 birim sağa → 7/3). Sayılar
      kendiliğinden yeniden yazılır; çentikler kare çizgilerinde kalır. Bir geri alma adımı. Dosya biçimi değişmez (uzunluklar
      zaten saklanıyor). Eksenler gizliyken tutamaç yok. Tahtada dokunma alanı köşe tutamaçlarınınki kadar.
    - Sınırlar: O çerçevenin dışına çıkmaz; sağ ve yukarı en az 1 birim (ok ve "x", "y" yazısı orada); sol ve aşağı 0'a
      inebilir (O sol alt köşeye gelince I. bölge olur, Bölge düğmesi kendiliğinden işaretlenir).
    - Kullanıcı kararı bekleyen: görünür tutamaç (önerilen) mi, tutamaçsız doğrudan O'yu sürüklemek mi; sağ/yukarı da 0'a
      inebilsin mi (yalnız II., III. ya da IV. bölge); I. bölgeden Dört Bölge'ye geçince çerçeve büyüsün mü (bugünkü)
      yoksa aynı çerçevede O ortaya mı gelsin.
    - **Karar (kullanıcı, 2026-12-25):** "görünür tutamaç olsun, sağ ve üst en az 1 kalsın, bir bölgeden dört bölgeye geçiş
      çerçeve iki katına çıkacak şekilde kalsın. uygula yerelde". Uygulandı: O'da dolu mavi, beyaz kenarlı daire (tek eksen
      takımı seçili ve eksenler görünürken); öncelik kare tutamaçlardan önce; dokunma alanı köşe tutamaçlarınınki kadar.
      Denendi: `npm test` (Node 333, Playwright 10; `coordinate-axes`'a iki test), yerel Electron'da fareyle sürükleme.
- **Kalem paletinde yalnız seçili olmayan kalem (2026-12-25, kullanıcı isteği; yerelde yapıldı, gönderilmedi).** Kullanıcı:
  "Kalem aracı seçili iken açılan bu kalem seçim panelinde iki kaleme de gerek var mı? … Normal kalem seçili iken Kalem
  aracında normal kalem gözükse. kalem aracına tekrar tıklayınca üstte açılan kalem seçim panelinde sadece fosforlu kalem
  gözükse. eğer fosforlu kalemi seçersem kalem aracında fosforlu kalem gözükecek seçim panelinde ise normal kalem.
  Kodlama yapma sadece anladığını anlat." Bugün: düğme son seçilen kalemin simgesini taşır; kalem etkinken düğmeye basınca
  palet iki kalemi de gösterir, seçili olan işaretli. İstenen: palette yalnız öteki kalem; seçince düğme onu, palet
  ötekini gösterir. Koordinat eksenleri aracı kullanıcı denemesinde tamam (2026-12-25).
  - **Yapıldı (yerelde, 2026-12-25; kullanıcı: "kalemi böyle yap bi bakayım önce yerelde"):** yalnız kalem grubu;
    `ToolGroup`'a `hideSelectedOption` eklendi, seçili kalem palette `hidden` (CSS `.sidebar__pen-option[hidden]`).
    Silgi ve şekil grupları değişmedi. Denendi: `npm test` (Node 333, Playwright 10; `storage-ui`'ye iki denetim),
    yerel Electron'da iki yön de ekran görüntüsüyle. Kullanıcı denedi: "kalem tamam" (2026-12-25).
  - **Silgi de aynı (yerelde, 2026-12-25; kullanıcı: "silgiyi de aynı yap"):** silgi grubu da `hideSelectedOption`;
    Normal Silgi seçiliyken palette yalnız Çizgi Silgi, tersi de öyle (CSS `.sidebar__eraser-option[hidden]`). Şekil
    grubu değişmedi. Denendi: `npm test` (Node 333, Playwright 10; `storage-ui`'ye iki denetim daha), yerel Electron'da
    iki yön de ekran görüntüsüyle. Kullanıcı denedi: "silgi de tamam" (2026-12-25).
  - **Şekil paleti de aynı (yerelde, 2026-12-25; kullanıcı: "şekil paletini de aynı yap", "yerelde kalsın"):** seçili
    şekil düğmede, palette öteki dördü. Üç grup da gizlediği için `hideSelectedOption` ayarı kaldırıldı: `ToolGroup`
    seçili seçeneği her zaman gizler (CSS `.sidebar__shape-option[hidden]` eklendi). Denendi: `npm test` (Node 333,
    Playwright 10; `storage-ui`'de beş şeklin her biri için denetim), yerel Electron'da Çizgi ve Çember seçiliyken
    ekran görüntüsüyle. Kullanıcı denedi: "şekil paleti de tamam" (2026-12-25).
  - **Kılavuz paleti de aynı (yerelde, 2026-12-25; kullanıcı: "sayfa klavuz çizgileri paleti de aynı olur mu?" / "evet
    uygula, yerelde kalsın"):** `GuideControl` seçili kılavuzu palette gizler (CSS `.sidebar__guideline-option[hidden]`);
    açılışta ve Yeni Çizim'de Çizgisiz seçili, palette öteki üçü. Kılavuz bir araç olmadığı için düğme her basışta
    paleti açar (değişmedi). `guides-ui` testi uyarlandı: seçenek boyutu yalnız görünenlerde ölçülür, Çizgisiz ve
    Yatay Çizgili seçiliyken görünen üç seçenek denetlenir. Denendi: `npm test` (Node 333, Playwright 10; 1600 ve 760 px,
    tahta açık/kapalı), yerel Electron'da Çizgisiz ve Kareli seçiliyken ekran görüntüsüyle. Kullanıcı denedi: "kılavuz paleti de tamam"; "daha sonra palet işine devam ederiz" (2026-12-25).
- ~~**Dosya uzantısı (24 Ekim 2026):**~~ **Yapıldı (0.0.11, 2026-12-13)**, aşağıdaki "Yapıldı" notu.
- **Avuçla silme (24 Ekim 2026, beklemede; kullanıcı 2026-12-13: "şimdilik avuçla silme beklesin"):** Silgi seçmeden avuçla silme. Plan:
  büyük temas (ör. >3 cm, `PointerEvent.width/height`) temas süresince geniş silgi
  gibi çalışır, bırakınca önceki araca dönülür. Tahtanın temas boyutu bildirmesine
  bağlı; önce tahtada parmak/avuç/iki parmak temas boyutları günlüğe yazılıp
  ölçülmeli. Avucun birden çok nokta gibi gelmesi iki parmakla yakınlaştırmayla
  karışmamalı. Tahta boyut bildirmiyorsa güvenilir yol yok.
- **Geliştirme önerileri (24 Ekim 2026):**
  - ~~GitHub Actions: her push'ta `npm run typecheck` + `npm test`.~~ Kullanıcı (2026-12-13): "github iş akışı diğer
    kardeşlerdekiler nasılsa bunda da öyle olsun." Kardeşlerde ayrı CI yok; ortak `release.yml` Playwright ayarını görünce
    Chromium kurup `npm test` çalıştırır. drAW'da da öyle (0.0.11).
  - ~~Tek test komutu~~ **Yapıldı (0.0.11):** `npm test` = Node testleri + Playwright (`tests/browser.spec.ts`).
  - Çizim gecikmesi için önce tahtada kare süresi ölçümü, sonra optimizasyon (aşağıda "Çizim gecikmesi").
  - ~~`ToolbarPanel.ts` bölünmeli~~ **Yapıldı (0.0.11):** `src/ui/toolbar/`.

## Tahta modu kalem kalınlıkları (2026-10-28)

- **Bulgu (kullanıcı, Yol 1, 1920×1080):** tahta modunda çizgiler çok kalın. Şu an
  `SMARTBOARD_LINE_WIDTHS = [24, 30, 36, 42, 50, 56, 70, 90]`, varsayılan 42
  (`src/platform/DeviceProfile.ts`); normal mod 1–32, varsayılan 6.
- **Açık soru:** tahtanın kendi bilgisayarının çözünürlüğü (test kılavuzundaki bilgi
  komutu, `xrandr | grep '*'`). 4K ise aynı değerler orada yarı kalınlıkta görünür ve
  Yol 1'deki izlenim yanıltıcıdır; 1080p ise değerler düşürülmeli.
- **Öneri:** 1080p çıkarsa `[12, 16, 20, 24, 30, 36, 44, 56]`, varsayılan 20 (bugünkünün
  yaklaşık yarısı); en ince iki değer el yazısı, kalınlar vurgu için. Daha doğrusu,
  kalınlığı ekranın fiziksel boyutuna göre hesaplamak.
- **Kullanıcı kararı ve uygulama (2026-10-28):** masaüstündeki 6 px tahtada iyi göründü; "42 fazla,
  düşür; silgi boyutu aynı kalsın". Tahta kalemi `[6, 8, 12, 16, 20, 28, 40, 56]`, varsayılan 16
  (parmakla ≈ 8 px). Silgi ve metin boyu paletteki sıraya göre eski değerleri (24–90) korur
  (`DeviceProfile.ts` `boardSizeStep`); `tests/pointer-eraser.test.cjs`.
- **Geri dönüş (kullanıcı, 2026-10-31):** 16 tahtada ince kaldı (PC ve mobilde sorun yok): "tahtada eskisi gibi olsun; biraz
  kullandıktan sonra tekrar düşünürüm." Tahta kalemi yeniden `[24, 30, 36, 42, 50, 56, 70, 90]`, varsayılan 42; `boardSizeStep`
  gereksiz kaldığı için silindi, silgi ve metin boyu değişmedi. Kullanıcı deneyip yeniden karar verecek; ara değer istenirse
  16 ile 42 arası (ör. 28) düşünülebilir.
- **Karar (kullanıcı, 2026-12-13):** "bu haliyle kalınlık iyi." Kapandı.

## Mobilde yatay kullanım (2026-10-28)

**Kullanıcı isteği (2026-10-28, yalnız not):** mobilde yatay kullanıma izin vermesek nasıl olur?
Değerlendirme (öneri): Android'de yön `MainActivity` / manifestte `screenOrientation` ile
kilitlenebilir; ama kilit yalnız **telefonlara** uygulanmalı (en küçük ekran genişliği < 600 dp).
Tabletler ve Android'li akıllı tahtalar yatay ekranlıdır, dikeye kilitlemek onları bozar. Web'de
yön ancak tam ekranda kilitlenebilir (`screen.orientation.lock`); kilitsiz yatayda bir "telefonu
dik tutun" uyarısı alternatif. Açık sorular: yalnız telefonda mı, yalnız Android paketinde mi,
web'de de mi? ~~Kullanıcı kararı bekliyor.~~ **Kapandı (kullanıcı, 2026-12-13):** "gerek kalmadı bencede" — çubuk her
yönde altta olduğu için yön kilidi yok.

## Çizim gecikmesi (tahta)

- Belirti: Tahtadaki kurulu programda yazı/çizgi parmağın gerisinden geliyor; PC'de
  hissedilmiyor. Kullanıcı tahtada deneyip geri bildirim verecek; iş ondan sonra.
- Olası sebepler: her `pointermove`'da tüm sahnenin baştan çizilmesi
  (`DocumentRenderer.render`); `StrokeRenderer`'da kesit başına `beginPath()+stroke()`
  ve kare başına `new Point`; `getCoalescedEvents` ile nokta sayısının katlanması;
  tahtada GPU hızlandırmanın kapalı olması (Electron bayrakları, swiftshader).
- Yapılmadı: artımlı çizim, sahne önbelleği, toplu path, nokta seyreltme, rAF
  birleştirme. Undo, seçim, zoom/pan, boyut, kılavuz ve resim yüklemede önbelleğin
  geçersiz kılınması planlanmalı.
- **Ölçüm kutusu (kullanıcı, 2026-12-13):** "tahtaya bağlanınca deneyelim ölçüm kutusunu." `?olcum=1` önerisi (aşağıda
  "Akıllı tahta testleri") tahtaya bağlanılan gün kodlanıp denenecek; şimdilik kodlanmadı.

## Klasör bağlama — bekleyen ayrıntılar

- **Üç küçük iş (2026-12-25, kullanıcı: "klasör bağlamadaki üç küçük işi yap. ancak sadece yerelde kalsın. yeni sürüm vb
  yayınlama henüz."). Kodlandı, yalnız yerelde commit'li; GitHub'a gönderilmedi, sürüm yok.**
  1. ~~Açılışta otomatik bağ geri yükleme~~: `restore()` Eylül'deki araç çubuğu birleştirmesinde açılıştan düşmüştü;
     yeniden `Application`'dan çağrılıyor. Uygulama bağlıyken kapatıldıysa açılışta bağ kurulur ve bağlı fotoğraftan
     sonraki fotoğraf boş çizime gelir (Yeni Çizim gibi). Son fotoğrafta kapatıldıysa ya da dosya artık yoksa bağ
     kurulmaz; son fotoğrafın adı sağ üstte soluk "(bağ yok)" kalır, dokununca yeniden açılır. Sayfa doluysa fotoğraf
     konmaz (açılışta sayfa hep boş). Klasöre erişilemiyorsa (ör. USB takılı değil) sessizce normal açılır, bağ
     sonraki açılış için saklı kalır.
  2. ~~Bağlı butonun ipucunda klasör adı~~: "Klasör Bağını Kopar (Dönüşümler)"; erişilebilir ad değişmedi.
  3. ~~Tutucu silinince kısa bilgi notu~~: fotoğraf kendi çiziminde silinince (silgi, seçip silme, Temizle) sağ üstteki
     adın altında 4 saniye "Fotoğraf silindiği için klasör bağı koptu." görünür (`.link-notice`, CSS animasyonu);
     elle Klasör Bağını Kopar'da çıkmaz.
  Denendi: tip denetimi, `npm test` (Node 313, Playwright 10; `photo-autosave`'a beş test), yerel Electron'da ayrı
  profille: açılışta 2. fotoğraf geldi, ipucu, silince not, son fotoğrafta kapatılınca soluk ad.
- **Fotoğrafı kenarlardan kırpma (2026-12-21, kullanıcı isteği). Yapıldı (0.0.12, 2026-12-21).** Kullanıcı: "fotoğraf tutucunun
  kenar orta noktalarından tutarak fotoğrafın kenarlarından istediğim kadar kısmının gözükmemesini istiyorum … fotoğraf
  yeniden boyutlanmayacak alttan istediğim kadar kısmı kırpılacak … alt orta tutamacı aşağı doğru kaydırdığımda daha önce
  gözükmeyen kısım tekrar gözükecek … köşe tutamaçlar da yine aynı görevlerini yapmaya devam edecekler." Ör. altındaki
  şıklar gizlenir, sonra açılır.
  - Çerçeve fotoğrafa bakan bir pencere: kenar ortasındaki tutamaçlar fotoğrafı küçültmeden o kenardan gizler (kırpar);
    geri çekince gizlenen kısım yeniden görünür. Kırpılan kısım silinmez; pencere fotoğrafın kendi çerçevesinden dışarı
    açılmaz (tutamaç orada durur, fotoğraf gerilmez). Köşe tutamaçları eskisi gibi orantılı boyutlandırır, kırpma oranı
    korunur. Geniş fotoğrafın üstündeki/altındaki boşluk önce kapanır, sonra fotoğraf kırpılır.
  - Kırpma çizimle kaydedilir (isteğe bağlı alan; eski çizimler aynen açılır), önizlemede de görünür, Geri al/Yinele ile
    geri alınır; seçim, dokunma ve silgi görünen kısma göre çalışır.
  - **Kararlar (kullanıcı, 2026-12-21: "önerilerin gibi olsun"):** (1) Sonraki fotoğraf hep tam gelir. (2) Önceki bir
    fotoğrafa dönünce o fotoğrafın kırpması hatırlanır (uygulama açık kaldıkça, dosya adına göre). (3) Önceki/Sonraki
    düğmeleri kırpmada yerinde kalır, yalnız köşeden boyutlandırınca kayar; sonraki fotoğraf kırpılmamış boyu alır.
    (4) Bütün resimlerde (Ekran Alıntısı dahil); resimle birlikte çizgi ya da metin de seçiliyse (ya da birden çok resim)
    kenar tutamaçları bugünkü gibi boyutlandırır. (5) En az görünür boy 20 px; sürüklerken gizlenen kısım soluk görünür.
  - Kullanıcı: değişiklik şimdiki duruma geri alınabilsin; hiçbir yerde yayımlanmasın, yalnız yeni .deb masaüstüne;
    tahtada sorunsuz kullanınca kullanıcı her yerde yayımlar. İş yerel `fotograf-kirpma` dalında (`main` 0.0.11'de kaldı).
  - **Kodlandı (2026-12-21, `fotograf-kirpma` dalı, GitHub'a gönderilmedi):** `DocumentImage` çerçevesini korur, üstüne
    `crop` payları; çizim `getVisibleRect()`'e kırpılır (`renderers/drawDocumentImage.ts`, önizleme de); seçim, dokunma ve
    silgiler görünen kısma bakar; `SelectionTool` tek resimde kenar tutamacını kırpmaya çevirir; `LinkedPhotoManager`
    kırpmaları klasör + dosya adına göre hatırlar, sonraki fotoğraf tam ve kırpılmamış boyda gelir. Denendi: tip
    denetimi, `npm test` (Node 302, Playwright 9; yeni `tests/image-crop.test.cjs`, `selection-switch` ve
    `photo-autosave`'a kırpma testleri, gerçek fareyle `tests/crop-ui.html`). Tek resimde kenarla germe artık yok
    (bilerek; birden çok nesnede sürüyor). Deneme paketi: sürüm `0.0.12-kirpma.1` (Debian'da `0.0.12~kirpma.1`: tahtadaki 0.0.11'in üstüne
    güncelleme olarak kurulur, gerçek 0.0.12 de bunun üstüne; yalnız dalda, `main`'e alınırken gerçek sürüm numarası
    verilir), `~/Masaüstü/drAW_0.0.12-kirpma.1_amd64.deb`. Bekleyen: kullanıcının tahtada denemesi.
    **Geri almak:** `git switch main` (dal silinmek istenirse `git branch -D fotograf-kirpma`); tahtaya 0.0.11 .deb'i
    (`~/Masaüstü/DEBLER/drAW_0.0.11_amd64.deb`) yeniden kurulur. Beğenilirse: dal `main`'e alınır, deneme sürüm
    numarası geri çevrilip `npm version patch` ile yayımlanır.
  - **Yayın (2026-12-21, kullanıcı: "pcde de tahtada süper. yayınlayabiliriz."):** dal `main`'e alındı (ileri sarma), `npm version patch`
    deneme numarasından 0.0.12'ye geçti; GitHub, madematik.com/drAW, Projelerim SQL'i ve Play.
  - **Tahta denemesi (2026-12-21, kullanıcı):** "ekran alıntısı hariç denedim. sorun yok." Ekran alıntısında kırpma
    tahtada denenmedi (kod aynı; Node testleri her resimde çalışır).
  - **İki ek istek (2026-12-21, tahta denemesinden sonra; kullanıcı onayladı):**
    1. Kullanıcı: "fotoğraf tutucu üzerindeki önceki/sonraki butonları her zaman tutucunun solunda ortalı olsun."
       Önceki/Sonraki düğmeleri görünen kısmın sol kenarında, dikeyde ortasında durur (karar 3'ün yerine). Kırpmadan
       ilerlerken yerleri değişmez (görünen kısım çerçevedir; çerçevenin sol kenarı ve boyu her fotoğrafta aynı);
       alttan/üstten kırpınca görünen ortaya, soldan kırpınca görünen sol kenarla kayar, sağdan kırpınca kaymaz;
       sürüklerken anlık kayar.
    2. Kullanıcı: "bağlantı koptuktan sonra o dosya yoluna tıklayınca eğer dosya yerinde ise o son dosyayı açabilir
       miyiz?" … "o bağlantıya tıkladığımda son dosya yeni bir çizimde açılsa nasıl olur?" Karar: bağ kopukken sağ
       üstteki soluk ada dokunmak (ipucu "Son fotoğrafı yeniden aç") klasörü yeniden bağlar ve o son fotoğrafı açar
       (sonrakini değil); onay sorulmaz. Şimdiki çizim doluysa Yeni Çizim gibi kaydedilip yeni çizimde açılır; boşsa
       (çizgi, yazı, resim yok) boş kayıt birikmesin diye o sayfaya gelir. Dosya yerinde değilse "Fotoğraf Bulunamadı"
       uyarısı, başka değişiklik yok. Aynı oturumda kırpılmışsa kırpması geri gelir. Yalnız masaüstü uygulamasında.
  - **Kodlandı (2026-12-21, aynı dal):** `SelectionTool.updatePhotoNavButtons` `getVisibleRect()`'e bakar;
    `LinkedPhotoManager.reopenLastPhoto` (etiket `link-status--reopen`; tam yol yeni `draw:photo-last-file` anahtarında,
    eski etiketlerde son bağlanan klasörden bulunur; dolu çizimde Yeni Çizim akışını `setNewDrawingRunner` ile
    `ToolbarPanel`'den kullanır; kayıt sürerken ikinci dokunuş açılışı bozmaz). Denendi: tip denetimi, `npm test`
    (Node testleri, gerçek fareyle iki Playwright testi: düğmelerin yeri, soluk ada dokunma). Deneme paketi
    `0.0.12-kirpma.2` → `~/Masaüstü/drAW_0.0.12-kirpma.2_amd64.deb`; kullanıcı PC'de ve tahtada denedi, sorun yok.
- **Fotoğraf tutucunun yeri ve en büyük genişliği (2026-12-25, kullanıcı isteği). Kodlandı, yalnız yerelde (kullanıcı: "panel açıkken bağımsız olarak, uygula ama yerelde kalsın").** Kullanıcı: "fotoğraf
  tutucu çok az daha alta yerleşsin ve sağ panel kapalı iken genişlik en fazla sağ panel açma kapama okuna (hatta bu okun
  biraz daha soluna) kadar genişleyebilsin. Kodlama yapma açıkla sadece." Bulgu: "Analitik Dönüşümler" klasöründe 1920×1080
  ekranda 7 fotoğraf ((3), (4), (5), (6), (8), (9), (10); en/boy 3,6–4,4) ekran genişliğine dayanıyor, sağ ucu panel okunun
  altına giriyor.
  - Bugün: tutucu çizimin sol üstünde (16, 16) (`HOLDER_MARGIN`); boy ekranın yarısı; en fazla genişlik pencere − 2×16,
    yani sağda 16 px kalır; panel kapalıyken ok (40 px) sağ kenarda durduğu için fotoğrafın ucu okun altında kalır.
  - Öneri: (1) üst boşluk 16 → 32 px (yalnız aşağı; sol 16 kalır); seçimin ✕ düğmesi ve sağ üstteki soluk ad için yer
    açılır. (2) en fazla genişlik: sağda ok (40 px) + 16 px boşluk bırakılır → pencere − 16 − 56 (1920'de 1888 → 1848 px).
    Çerçeve boyu değişmez; geniş fotoğraf çerçeveye sığdırılır (altında/üstünde boşluk), Önceki/Sonraki düğmeleri yerinde.
    (3) yalnız yeni yerleşen fotoğraflar (bağlama, ◀▶, Yeni Çizim, açılışta geri kurma, soluk ada dokunma); kayıtlı
    çizimler değişmez; kullanıcının verdiği boy korunur, yalnız yeni sınırı aşmaz. Tahtada da ok 40 px genişlikte.
  - Kullanıcı kararı bekleyen: panel **açıkken** sınır ne olsun — (a) panelden bağımsız aynı sınır (önerilen: paneli
    açıp kapamak fotoğrafı değiştirmez, açık panel geçici olarak üstünü örter) ya da (b) panel açıkken yerleşen fotoğraf
    panelin soluna kadar. Üst boşluk değeri (32 önerisi) kullanıcı deneyince ayarlanabilir.
  - **Karar ve uygulama (2026-12-25):** (a) panelden bağımsız. `HOLDER_TOP` 32, `HOLDER_RIGHT_RESERVE` 40 + 16; en fazla
    genişlik pencere − 16 − 56. Denendi: `npm test` (Node 313, Playwright 10; `photo-autosave`'daki ölçüler 1248 → 1208),
    yerel Electron'da 1920×1080'de "Dönüşümler (10).jpg": çerçeve 16…1864 px, ok 1880'de başlıyor.
  - **Gözlem:** çok geniş fotoğrafta seçimin ✕ düğmesi (çerçevenin sağ üst köşesinde) sağ üstteki soluk adın ucunu
    örtüyor; önceden de vardı. Tamamen ayırmak için çerçevenin yaklaşık 60 px aşağı inmesi gerekir. Kullanıcı (2026-12-25):
    "32 px'te kalsın".
- **Fotoğraf çerçevesinin yüksekliği sabit kalsın (2026-12-06, kullanıcı isteği). Yapıldı (0.0.11, 2026-12-13).** Kullanıcı:
  "klasör bağlamada eklenen fotoğraf çerçevesinde yükseklik değişmesin ki sonraki önceki butonu hep aynı yerinde
  kalsın." Bugün: fotoğraf ekran yüksekliğinin yarısı boyunda eklenir, en-boy oranı korunur ve ekrandan geniş
  olamaz (`LinkedPhotoManager.holderSize`). Yatay, geniş bir fotoğraf ekran genişliğine sığdırılınca boyu kısalır.
  Önceki/Sonraki düğmeleri fotoğrafın sol kenarında, dikeyde tam ortasındadır (`SelectionTool.updatePhotoNavButtons`,
  `midY ± 26`); boy kısalınca orta yukarı kayar, düğmeler de kayar. Sol kenar sabit olduğu için yatayda kayma yok.
  Öneri: çerçeve hep aynı boyda kalsın (bugünkü amaçlanan boy: ekranın yarısı ya da kullanıcının elle verdiği boy);
  geniş fotoğraf bu çerçevenin içine sığdırılsın (üstte ve altta boşluk kalır), düğmeler de çerçevenin ortasında
  dursun. Seçenek: çerçeve yerine yalnız düğmeleri sabitlemek (çerçevenin üstünden amaçlanan boyun yarısı kadar
  aşağıda); ama kısa fotoğrafta düğmeler fotoğrafın altına düşer, bu yüzden önerilmez.
- **Son açılan fotoğrafın adı köşede kalsın (2026-12-06, kullanıcı isteği). Yapıldı (0.0.11, 2026-12-13).** Kullanıcı: "bağlı
  olan fotonun ismi köşede yazıyor … bağlantı koptuğunda … son açılan fotonun ismi köşede yazılı kalabilir mi?"
  Bugün: sağ üstteki gri yazı (`.link-status`, `\Klasör\dosya.jpg`) yalnız bağ varken görünür; başka bir kayıt
  açılınca (bağ askıda) da görünür. Bağ kopunca (`unlink` → `refreshButton`) gizlenir. Bağın koptuğu yerler: Klasör
  Bağını Kopar düğmesi; bağlı fotoğrafı kendi çiziminde silmek (silgi, seçip silme); fotoğrafın klasörde
  bulunamaması; **klasörün son fotoğrafındayken Yeni Çizim** (sıradaki fotoğraf yok → `placePreparedPhoto(null)` →
  bağ kopar). Son durum, dersin son sorusunda adın kaybolması demek. Öneri: bağ kopunca son fotoğrafın adı aynı
  yerde kalsın; bağın olmadığı belli olsun diye daha soluk ya da sonunda küçük bir "(bağ yok)" ile. Yeni bir klasör
  bağlanınca yeni adla değişir. Karar bekleyen: soluk görünüş mü, "(bağ yok)" yazısı mı.
  Uygulama kapanıp açılınca da görünsün (kullanıcı sordu: "büyük iş mi çıkar?" — hayır: bağ ve son klasör zaten
  localStorage'da (`draw:photo-link`, son klasör anahtarı); son adın da bir anahtarı olur, açılışta okunup soluk
  gösterilir; yaklaşık yirmi satır ve bir test). Önerilen silinme kuralı: yeni klasör bağlanınca yeni adla değişir;
  Klasör Bağını Kopar düğmesine bilerek basınca silinir; kendiliğinden kopmalarda (son fotoğraftan sonra Yeni Çizim,
  fotoğrafı silme, fotoğrafın bulunamaması) kalır, kapatıp açınca da görünür. Kullanıcı: "nota ekle sadece"
  (2026-12-06) — kodlanmadı.
  Karar (2026-12-13): "sadece bağ koptuğu anda sağ üst köşede soluk ve dosya adı + bağ yok olabilir" — soluk ve
  "(bağ yok)" ikisi birden.

## Pardus Yazılım Merkezi başvurusu

**Kullanıcı (2026-12-13):** "şimdilik beklesin."

Amaç mevcut çalışan sürümü en az riskle başvuruya hazırlamak; mimari, paket adı
(`draw`), çalıştırılabilir ad (`drAW`), lisans (MIT) ve kullanıcı veri biçimi
kullanıcıya sormadan değiştirilmez; kullanıcının sistemine izinsiz paket kurulmaz,
`/etc`, `/usr` vb. elle değiştirilmez.

- Yapıldı (24 Ekim 2026): `.desktop` `Categories=Education;`, `Comment[tr]`;
  `.deb` `Section: education`; `desktop-file-validate` geçti.
- Kalanlar: `lintian` denetimi (sistemde kurulu değil); kurulum/kaldırma
  (`apt install ./*.deb`, `apt remove/purge`) ve menüden açılma kontrolü; README'ye
  Pardus/ETAP kurulum-kaldırma bilgisi; `PARDUS_SUBMISSION.md` (bilinmeyen alanlar
  "KULLANICIDAN BİLGİ GEREKİYOR" olarak işaretlenir); paket açıklamasının
  Türkçeleştirilmesi/genişletilmesi; `.deb` `postinst/postrm` betiklerinin
  incelenmesi.

**Durum denetimi (2026-12-28, 0.0.15 paketi üzerinde, kullanıcı "rapor ver"):**
- `lintian` hâlâ kurulu değil, çalıştırılmadı. Kurma çalışıyor (`dpkg -i`); `apt remove/purge` ve menüden açılma denenmedi.
- Depoda README yok (README'ye eklenecek Pardus bilgisinin önce dosyası yazılmalı); `PARDUS_SUBMISSION.md` yazılmadı.
- **Paket açıklaması kusurlu:** `control`'de kısa açıklama satırı boş, uzun açıklama tek satır ("drAW — Etkileşimli tahta
  ve çizim uygulaması"). Düzeltilmeli, Türkçe ve daha uzun yazılmalı.
- **Telif dosyası yok:** pakette `/usr/share/doc/draw/copyright` yok (Debian kuralı; `lintian` hata sayar). Yalnız
  `changelog.gz` var.
- `postinst/postrm` okundu: electron-builder'ın standart betikleri (update-alternatives ile `/usr/bin/drAW`, MIME ve
  masaüstü veritabanı güncellemesi). Kaldırınca kendilerini temizliyor. İncelemede soru çıkabilecek iki yer:
  `chrome-sandbox` kullanıcı ad alanı olmayan sistemde SUID (4755) yapılıyor; AppArmor açıksa profil
  `/etc/apparmor.d/drAW`'a kopyalanıyor.

**Pardus mağazası araştırması (2026-12-28, kullanıcı "evet araştır ve yol haritasına not et"):**
- Mağaza = Pardus Yazılım Merkezi (`pardus-software`, Python + GTK, bakımı Pardus ekibinde;
  github.com/pardus/pardus-software). Web yüzü: apps.pardus.org.tr.
- **Başvuru yolu:** "Uygulama Öner" formu: apps.pardus.org.tr/suggestapp (giriş gerekmiyor) ya da Yazılım Merkezi'nin
  içindeki aynı pencere. Alanlar: Uygulama Adı, Web Sitesi, Adınız, E-Posta Adresiniz, Neden. Uygulamadaki pencerede
  hepsi zorunlu, e-posta ve web adresi biçimi denetleniyor, "Neden" en çok 500 karakter. Form ayrıca makinenin MAC
  adresini ve dağıtım sürümünü gönderiyor.
- **Paketi kim yükler:** Yazılım Merkezi kurulumu apt ile yapar (`python3-apt`), yani uygulama ancak Pardus depolarına
  girerse mağazadan kurulur. Geliştiricinin paket yükleyebileceği bir geliştirici hesabı ya da yükleme sayfası
  bulunamadı; öneriyi Pardus ekibi değerlendirip depoya alıyor. Eski bir habere göre (shiftdelete.net, Pardus Mağaza)
  mağazaya "çok kullanılan ve kararlılık kazanmış" uygulamalar alınıyor; güncel kabul ölçütleri **yayımlanmamış**,
  bulunamadı. Geri bildirim kanalı: talep.pardus.org.tr.
- Lisans, paket biçimi, inceleme süresi ya da başvurudan sonrası için yazılı bir kural bulunamadı. Pardus Debian
  tabanlı (Pardus 23 = bookworm, Pardus 25 = trixie); Debian'daki gibi MIT'li bir paket `main`'e uygundur. Electron
  uygulamasının hazır derlenmiş deb'i mi alınır, kaynaktan mı derlenir, bilinmiyor. Pardus ekibine sorulabilir.
- **Bu durumda hazırlık:** paketin kendisi kusursuz olmalı (açıklama, `copyright`, `lintian`, kaldırma denemesi),
  çünkü ekip doğrudan GitHub'daki deb'i inceleyecek. Önerilecek bilgiler:
  - Uygulama Adı: drAW.
  - Web Sitesi: madematik.com (kullanıcı kararı 2026-12-28).
  - Adınız: Adem VAROL; E-Posta: ademvarol@madematik.com (kullanıcı kararı 2026-12-28).
  - Neden (kullanıcı 2026-12-28: "github deposunu da paylaşmalıyız"; Play'de yayında olduğu da yazılır; 2026-12-29
    kullanıcı: "elle çizilen şekilleri düzelten sihirli kalem şeklinde düzelt"; 459 karakter, sınır 500; gönderilmeden
    önce kullanıcıya gösterilir): "drAW, Pardus ETAP akıllı tahtalarda gerçek derslerde kullanılan, öğretmenler için
    yapılmış ücretsiz ve açık kaynaklı (MIT) bir tahta ve çizim uygulamasıdır. Kalem, elle çizilen şekilleri düzelten
    sihirli kalem, koordinat düzlemi, kareli ve çizgili zeminler sunar; ETA Klavye ile çalışır; reklam ve veri toplama
    yoktur. Android sürümü Google Play'de, web sürümü madematik.com/drAW adresinde yayında. Kaynak kodu ve deb paketi:
    https://github.com/200709078/drAW"
  - GitHub deposu herkese açık (drAW, drAW2D, drAW3D; 2026-12-28'de denetlendi); açık kalmalı.
- Form dışarıya bilgi gönderir: **kullanıcı onayı olmadan gönderilmez.** Öneri sırası: önce paket kusurları
  (açıklama, telif dosyası, `lintian`), sonra kaldırma denemesi, sonra form.
- Kaynaklar: apps.pardus.org.tr/suggestapp, github.com/pardus/pardus-software (`src/MainWindow.py`
  `on_ui_suggest_send_button_clicked`), pardus.org.tr/en/pardus-applications/, shiftdelete.net/?p=176171.
- Kullanıcı (2026-12-28): form için e-posta `ademvarol@madematik.com`, ad Adem VAROL, site madematik.com; "Neden"
  ya da başka bir açıklama alanı varsa Google Play'de yayında olduğu da yazılır. Telefon formda istenmiyor; depoya yazılmaz.
  "Neden" taslağının sonuna eklenecek: "Android sürümü Google Play'de, web sürümü madematik.com/drAW adresinde yayında."

**Paket kusurları düzeltildi, `lintian` ile denetlendi (2026-12-28, kullanıcı "paket kusurlarını düzelt, lintian ile
denetle"; telif dosyası da hazırlandı):** `lintian` 2.122.0 (Debian trixie, Docker'da; sisteme kurulmadı).
- Önce (resmî 0.0.15 deb'i): E `description-synopsis-is-empty`, `no-copyright-file`, `missing-dependency-on-libc`,
  `shared-library-is-executable` (5), `unstripped-binary-or-object` (`libvulkan.so.1`), `embedded-library` (6),
  `dir-or-file-in-opt` (79); W `description-starts-with-leading-spaces` ve aşağıda kalanlar.
- Düzeltmeler (`package.json` `build`): `deb.fpm` ile kısa ve uzun Türkçe açıklama (Play'de yayında olduğu da yazılı);
  `build/linux/copyright` (DEP-5; drAW MIT, ayrıca Electron/Chromium lisanslarının yeri; iletişim Adem VAROL
  <ademvarol@madematik.com>) → `/usr/share/doc/draw/copyright`; `deb.depends`'e `libc6`;
  `scripts/after-pack-linux.cjs` `.so` dosyalarını 0644 yapıp soyar ve telif dosyasını 0644 yapar.
- Ayrıca bulundu: Electron paketine `node_modules/@capacitor/*` (Android Java kaynakları; Capacitor zaten `dist/`'e
  gömülü) giriyordu; yerel derlemede bunların Android derleme artıkları da (`build/intermediates`, binlerce dosya,
  ~4,5 MB) `app.asar.unpacked`'e düşüyordu (bugünkü yerel deb'de de vardı). `files`'a `!node_modules/@capacitor/**`
  eklendi; paket ~0,7 MB küçüldü. Derlenen uygulama açıldı (sayfa, tuval, araç çubuğu), `node --test` 382/382.
- Sonra (yerel, `umask 022`): yalnız E `dir-or-file-in-opt` (electron-builder deb'i `/opt/drAW`'a kurar) ve
  `embedded-library` (Electron'un içindeki Chromium kitaplıkları). İkisi electron-builder/Electron'un yapısından;
  değiştirmek kurulum yerini ve paketlemeyi baştan yazmayı gerektirir; Pardus ekibine söylenebilir. Kalan uyarılar
  electron-builder/fpm şablonlarından: bakım betikleri (`ischroot` tam yolu, hataları yok sayma, alternatifi `postrm`'de
  kaldırma), fpm'in Debian biçiminde olmayan `changelog.gz`'i, `License`/`Vendor` alanları. Yerel kopyadaki 0664 simge
  izinleri GitHub derlemesinde 0644 olur (resmî pakette izin uyarısı yoktu).
- Bir sonraki sürümle (0.0.16) GitHub paketlerine girer. drAW2D ve drAW3D'nin paketlerinde de aynı kusurlar olmalı
  (aynı electron-builder ayarları); taşınması kullanıcıya soruldu.
- Kalan: `apt remove/purge` ve menüden açılma denemesi, README, `PARDUS_SUBMISSION.md`, form.
- **Sıra (2026-12-29, kullanıcı "evet bu sırayla başla"):** README → drAW 0.0.16 → kaldırma denemesi → form (onayla).
  README yazıldı (2026-12-29): indirme bağlantıları (Play dahil), Pardus'ta `apt install/remove/purge`, kullanıcı verisi
  `~/.config/drAW` (kaldırınca silinmez), özellikler, geliştirme, lisans.
  drAW 0.0.16 çıktı (2026-12-29): GitHub paketinde izinler 0755/0644, açıklama ve telif dosyası var; lintian'da yalnız
  `dir-or-file-in-opt` ve `embedded-library` kaldı. Web, USB, Play (incelemede) ve Projelerim SQL'i güncellendi.
  Kaldırma denemesi (2026-12-29, bu bilgisayarda): `apt remove draw` → `/opt/drAW`, `/usr/bin/drAW`, menü kaydı ve
  `/usr/share/doc/draw` gider, paket `config-files` durumunda kalır; `apt purge draw` paketi tamamen siler; iki
  durumda da `~/.config/drAW` (30 çizim) yerinde kalır. 0.0.16 iki kez temiz kuruldu; `.desktop` geçerli
  (`desktop-file-validate`), Eğitim kategorisinde, simge `drAW.png`; menü kaydından (`gtk-launch drAW`) açıldı.
  **Öneri formu gönderildi (2026-12-29, kullanıcı web formundan, apps.pardus.org.tr/suggestapp, kendisi gönderdi).**
  Son "Neden" metni (kullanıcının düzeltmeleriyle, 437 karakter; aşağıdaki eski taslağın yerine geçer; telefon
  formda yok, yazılmadı): "drAW, ücretsiz ve açık kaynaklı (MIT) bir çizim uygulamasıdır; kalem, elle çizilen şekilleri düzelten sihirli kalem, hazır koordinat düzlemi, kareli ve çizgili zeminler, ekrandan görüntü alma, fotoğraf klasörü bağlama ve otomatik kayıt gibi özellikler sunar. Reklam ve veri toplama yoktur. Android sürümü Google Play'de, web sürümü madematik.com/drAW adresinde yayınlanmıştır. Kaynak kodu ve deb paketi: https://github.com/200709078/drAW"
  Web formu ile mağaza uygulamasındaki form aynı sunucuya gider (uygulamadaki ayrıca MAC ve Pardus sürümünü gönderir);
  bir kez göndermek yeter, yeniden gönderilmez. Sonraki adım: Pardus ekibinden ademvarol@madematik.com'a yanıt beklenir.
- **Kalan iki hata başvuruyu engeller mi? (2026-12-28, kullanıcı sorusu):** Pardus 25'in kendi deposunda
  (`depo.pardus.org.tr/pardus yirmibes`, bilgisayardaki apt listelerinden) electron-builder bağımlılık satırı taşıyan
  ~32 Electron uygulaması var; hepsi aynı iki hatayı taşır (`/opt`'a kurulum, gömülü Chromium kitaplıkları). contrib'de
  draw.io, Bitwarden, Signal, Element, Obsidian, balenaEtcher, Mattermost, Rocket.Chat, Zulip…; non-free'de eğitim
  uygulamaları Lumi, PictoBlox, altı TRT Çocuk uygulaması, Slack, Spotify… draw.io paketi üreticinin deb'i olduğu gibi
  (`Maintainer: draw.io`, `Section: default`, bizim düzeltmeden önceki boş kısa açıklamalı electron-builder ayarları).
  Sonuç: Pardus, Electron uygulamalarını üreticinin deb'iyle alıyor; bu iki hata engel değil. drAW büyük olasılıkla
  contrib'e girer (MIT, ama hazır derlenmiş Electron). Düzeltmek: `/opt` dışına kurulum electron-builder'ın deb'ini
  bırakıp paketi elle kurmayı, kurulu tahtalarda yükseltme yolunu ve AppArmor profilini yeniden yazmayı ister (bir
  günlük iş, ETAP tahtalarda risk); gömülü kitaplıklar Electron'da düzeltilemez (Debian'da ortak bir Electron paketi
  yok). Öneri: düzeltilmez.

## Yapıldı

- **0.0.11 (13 Aralık 2026, kullanıcı isteği):**
  - **`.drw` uzantısı:** masaüstü uygulaması çizimleri `.drw` olarak kaydeder (`ElectronStorageService`). Eski
    `.draw.json` kayıtları listelenir ve açılır; ilk kaydedişte `.drw`'ye geçer, eski dosya silinir. İki ad birden varsa
    kayıt bir kez görünür ve `.drw` okunur. Web ve Android'de kayıtlar IndexedDB'de, değişmedi. `tests/drawing-files.test.cjs`.
  - **Fotoğraf çerçevesi sabit boyda:** bağlı fotoğrafın çerçevesi hep amaçlanan boyda (ekranın yarısı ya da kullanıcının
    verdiği boy), ekrandan geniş olmaz; geniş fotoğraf çerçevenin içine oranı korunarak ortalanır (`DocumentImage`
    `fit: "contain"`, yalnız bu resimlerde kaydedilir). Önceki/Sonraki düğmeleri hep aynı yerde kalır.
  - **Son fotoğrafın adı:** bağ koptuğunda sağ üstte son fotoğrafın adı soluk ve eğik yazıyla, sonunda "(bağ yok)"
    ile kalır; kapatıp açınca da görünür (`draw:photo-last-name`). Yeni bir bağ kurulunca yeni adla değişir.
  - **☰ adı:** "Menüyü Aç" / açıkken "Menüyü Kapat" (ortak araç çubuğu kuralı).
  - **`ToolbarPanel` bölündü:** `src/ui/toolbar/` (düğmeler, paletler, ☰ menüsü, araç grupları, renk, kalınlık,
    kılavuz, alıntı, geri al/yinele, tuval koruması, yerleşim). Çubuğun HTML'i 1600/760/390 px ve tahtada eskisiyle
    aynı (yalnız bir öznitelik sırası farklı).
  - **Tek test komutu:** `npm test` = Node testleri + Playwright (port 4178; `storage-ui`, `guides-ui`, metin ve alıntı
    tarayıcı testleri). Sürüm iş akışı Playwright'ı kardeşlerdeki gibi çalıştırır.
  - Denendi: tip denetimi, `npm test` (Node 285, Playwright 8).

- **0.0.10 (13 Kasım 2026, kullanıcı isteği):**
  - **Yeni simge:** sağ üstten sol alta büyük bir kalem, sol üstte mavi A, sağ altta kırmızı W; kalem ön planda,
    satır çizgisi yok. Yuvarlak Android maskesinde hiçbir şey kesilmez. 9 Kasım'daki simgenin (kalemin ucu W'nin
    köşesinde) yerine; kullanıcı beş deneme arasından seçti. Bütün simgeler yeniden üretildi.
  - **Kapatan dokunuş çizmez:** ☰ menüsü, bir palet ya da çizimler paneli açıkken tuvale dokunmak yalnız onu
    kapatır. `ToolbarPanel`, pencerenin yakalama aşamasında bu basışı ve aynı temasın hareket/bırakılışını tuvale
    ulaştırmaz; temas sürerken gelen öteki parmaklar da yutulur. Sonraki dokunuş normal çizer.
  - **Önceki renk hep rengin yanında:** ☰ menüsüne geçmez. Telefonda (<480 px) 28 px'lik dar bir şerit; 400 px'ten dar
    ekranda düğmeler 40 px, aralık 2 px — böylece 360 px'te drAW, renk, önceki renk, geri al, yinele, kalem, silgi ve ☰
    sığar (320 px'te çubuk önceden de kayıyordu).
  - **Hakkında penceresi** (aşağıdaki bölüm): telefonda ☰ menüsünün en sonunda, PC'de ve tahtada çizimler panelinin
    başlığında, "ÇİZİMLER"in sağında ⓘ simgesi. Masaüstü uygulamasında bağlantılar sistem tarayıcısında açılır
    (`setWindowOpenHandler`, `will-navigate`).
  - Denendi: tip denetimi, `npm test` (282), `storage-ui` / `text-ui` / `guides-ui` (1600 ve 760 px, tahta açık/kapalı),
    alıntı (104) ve metin (59) tarayıcı testleri; 360/390/740/1366/1920 px'te dokunuş ve çubuk ölçümü.
  - Yayın (2026-11-13): GitHub v0.0.10, madematik.com/drAW canlıda, Projelerim indirme kayıtları SQL ile güncellendi,
    USB bellekteki tahta paketi 0.0.10. **Tahtada denendi (kullanıcı, 2026-11-13):** kapatan dokunuş çizmiyor, ⓘ Hakkında'yı
    açıyor, yeni simge görev çubuğunda ve menüde görünüyor.
- **Yeni logo ve Android sürümü (25 Ekim 2026, kullanıcı isteği):** Logo kalemin yerine
  çizgili kağıda elle yazılmış mavi A ve kırmızı W ile sade bir kalem; drAW2D/drAW3D'nin
  simge ailesiyle aynı zemin, renk ve çizgi kalınlığı. Bütün simgeler
  `public/img/app-icon.svg`'den `scripts/icons.sh` ile üretilir. Android sürümü
  drAW2D/drAW3D'deki Capacitor projesiyle aynı yapıda (`com.madematik.draw`, Android
  7.0+); kullanıcı kararıyla kaydetme/açma/dışa aktarma yok, uygulama web sürümündeki
  gibi çalışır (çizimler cihazda kalır). Geri tuşu açık olanı kapatır, arka plana
  geçerken çizim kaydedilir. Yerelde test anahtarıyla imzalı APK derlendi ve denetlendi.
  **Telefonda deneme (25 Ekim 2026, Xiaomi 2201116TG, Android 13, MIUI 14, test
  anahtarlı APK, USB ile):** çizim, geri tuşu (palet → panel → seçim → arka plan),
  arka plana geçince kayıt ve kapatıp açınca kaydın kayıtlar panelinde açılması, metin
  aracı ve Türkçe klavye, drAW çift dokunuşla katlama, yatay ekran, iki parmakla
  yakınlaştırma çalıştı. Bulunup düzeltilenler: sistem yazı ölçeği (1,5×) bütün
  yazıları büyütüyordu (WebView `textZoom` 100); metin kutusu iki satır ve sabit
  genişlikti, tuvaldeki yazının yarım satır üstünde kalıyor, sağdan taşıyordu (masaüstünde
  de vardı); dar ekranda panel açılınca yakınlaştırma düğmeleri ekrandan taşıyordu;
  yatay telefonda toolbar solda yalnız 4–5 düğme gösteriyordu (artık altta, kaydırılır);
  geri tuşu seçimi kaldırmıyordu.
  **Bekleyen:** imza secret'ları girildi (kullanıcı, 25 Ekim 2026); ilk gerçek Android
  derlemesi (`yayinla=false`) ile parolalar doğrulanacak. Sürüm yükseltme ve yayımlama
  kardeşlerle birlikte (kullanıcı kararı). Telefondaki test sürümü test anahtarıyla
  imzalı: gerçek APK kurulmadan önce kaldırılmalı.
- **Kılavuz testi sınırı (25 Ekim 2026):** `tests/guides-ui.html` çok kısa pencerede
  (ör. 840×380) %400 yakınlaştırmada çizgiyi tuvalin dışında arıyor ve başarısız oluyor;
  değişiklik öncesi kodda da aynı. Uygulamayla ilgisi yok; test örnek noktaları kısa
  tuvale göre seçilmeli.

- **Palet renkleri (24 Ekim 2026):** Beyaz tahtada zor görülen sarı `#ffff00` →
  `#d4ac00` (beyaza karşı kontrast 1,07 → 2,16; turuncudan ayrık kalsın diye daha
  koyu değil), yeşil `#00ff00` → `#00a000` (1,37 → 3,48). Tahtada görünürlüğü
  doğrulanacak.

## Fiziksel tahtada / Windows'ta doğrulanacaklar

- **Pardus ETAP maddeleri denendi (kullanıcı, 2026-12-13):** "bunları denedim sorun yok." Windows maddesi beklesin.

- Windows (beklemede, kullanıcı 2026-12-13): Alan alıntısı penceresinin hızı (önceden 4–5 sn). Hâlâ yavaşsa
  `%APPDATA%\drAW\logs\quick-capture.log` satırları istenir (kaynak/png/yüklendi/
  görünme adımları). Windows'un gerçek ekran yakalaması.
- ~~Pardus ETAP~~ (denendi, 2026-12-13): ekran klavyesinin tam ekranda otomatik açılması ve Türkçe giriş;
  Alan'a geçişteki beyaz ekranın kısalması; kılavuz paleti görünürlüğü ve konumu;
  toolbar'ın altta sabit kalması ve drAW çift dokunuşla katlanması; kılavuz
  çizgilerinin görünürlüğü; silgi boyutlarının hissi; klasör bağında dokunma,
  silgi, yeniden bağlama ve dosya seçicinin önceki konumu hatırlaması; tek ekranlı
  sistemde alıntı ekran eşleştirmesi; PipeWire/portal izin istemi.
- İki ekranlı Linux (dizüstü + tahta HDMI): drAW tahta ekranındayken Tam Ekran ve Alan
  alıntısı (28 Ekim'de hata verdi; eleme ve bütün masaüstünden kesme eklendi, bkz.
  `docs/tahta-test-notlari.md`). Hata sürerse `quick-capture.log` son satırı.

## Akıllı tahta testleri — yöntem (2026-10-26)

**Kullanıcı kararı:** Projelerde biraz daha ilerledikten sonra yapılacak; gerekirse üç yol sırayla
denenir:

1. **HDMI + dokunmatik USB ile tahta bilgisayara bağlı:** tahta büyük bir dokunmatik ekran olur;
   `npm run dev` ile anında deneme. Dokunma, iki parmak, araç çubuğu, kalınlık/renk görünürlüğü
   için. Tahta modu web'de `?tahta=1` ile zorlanabilir; dokunuş kayarsa ekran yansıtılır ya da
   dokunmatik HDMI çıkışına eşlenir. Çizimi bilgisayar yaptığı için tahtadaki gecikmeyi göstermez.
2. **Tahtanın kendi bilgisayarında, kurmadan:** `npm run dev -- --host`, tahtanın tarayıcısında
   `http://<bilgisayar-IP>:5173/?tahta=1`. Gerçek tahta donanımında web sürümü; gecikme için. Aynı
   ağ gerekir (okul ağı ayırıyorsa telefon paylaşımı). Electron'a özgü işleri sınamaz.
3. **Kurulu paketle (.deb / AppImage):** ETAP'a özgü maddeler (ETA Klavye, ekran alıntısı, klasör
   bağı, paket davranışı) ve sürüm öncesi son kontrol.
- drAW'da önce "Çizim gecikmesi (tahta)" için yol 2 ile ölçüm. **Öneri:** `?olcum=1` ile köşede kare
  süresi ve gecikmeyi gösteren küçük bir ölçüm kutusu; kullanıcı onayı bekliyor.

## Ortak araç çubuğu stili (2026-11-10, kullanıcı isteği; awCELL, awPDF, drAW, drAW2D, drAW3D; kodlanmadı)

Kullanıcı: "Bu menü sistemini awPDF ve drAW kardeşlerde de uygulayabileceğimiz bir şey olmalı. Aynı stile çekebilmek
için." awCELL'de araç çubuğu 39 düğmeden 13 düğmeye indirilirken kararlaştırıldı.

**Ortak kurallar** (beş projenin yol haritasında aynı; birinde değişirse ötekiler de güncellenir; ayrıntılı not ve
gerekçeler `awCELL/docs/yol-haritasi.md`'de):

1. **Taşma menüsü ☰ / ✕:** Sığmayan düğmeler sondan başlayarak ☰ menüsüne geçer; açıkken düğme ✕ olur ("Menüyü Aç" /
   "Menüyü Kapat"). "⋯" ve kaydırma okları kullanılmaz; pencere boyutu değişince yeniden hesaplanır. Örnek: awPDF
   `src/ui/toolbar.ts` (`mountOverflowMenu`).
2. **Kapanma:** ✕, dışarıya dokunma, Esc, Android geri düğmesi, menüden bir iş seçme (art arda seçim yapılan gruplar
   hariç).
3. **Gruplar:** Çubukta grup başına tek düğme ve ▾; tıklayınca açılır, üstüne gelince değil; aynı anda tek pencere.
4. **Son kullanılan:** Grup düğmesi son seçilen aracı/işi gösterir (drAW2D'deki gibi).
5. **Durum gösterimi:** Grubun içindeki etkin seçim grup düğmesinden de anlaşılır.
6. **☰ menüsünün içi:** Grup başlıkları simge ve etiketle görünür, yerinde (akordeon gibi) açılır, aynı anda tek grup
   açık. Herkesin tanıdığı simgeler grup içinde yalnız simge olarak yan yana; yanlış anlaşılabilecekler simge ve
   etiketle. Tek düğmeler simge ve etiketle, doğrudan iş yapar. Gerekçe: dokunmatikte ipucu (`title`) çıkmaz.
7. Dokunma alanları çubukta ve menüde aynı büyüklükte kalır.

Ortak kod paketi yok; her proje kendi kopyasını yazar, davranış aynı tutulur. Önce awCELL'de uygulanacak; bu proje
sonra, kullanıcı onayıyla.

**drAW'a uyarlama — kullanıcı kararı (2026-11-10); uygulandı (2026-11-10, aşağıdaki "Yapıldı" notu):**

Kullanıcı: "drAW araç çubuğu senin önerdiğin gibi olsun." Görüşülenler: awPDF gibi üstte sabit çubuk düşünüldü; tahtada
üst kenar yüksekte kaldığı ve çubuğa derste sık dokunulduğu için alt seçildi. Telefonu yalnız dikey ya da yalnız yatay
çalıştırmak (yön kilidi) da konuşuldu; dikey çubuk kalkınca gerek kalmadı.

- **Çubuk her zaman altta ve yatay.** Sola yaslanan dikey çubuk (`dock-left`, `updateToolbarLayout`'taki kenar seçimi)
  tamamen kalkar; dik tutulan telefonda da çubuk altta durur. Yön kilidi yok, telefon iki yönde de çalışır.
- **☰ / ✕ çubuğun sağ ucunda;** sığmayan düğmeler kaydırma yerine ☰ menüsüne geçer, menü yukarı doğru açılır. Kapanma
  ortak kurallardaki gibi (✕, dışarıya dokunma, Esc, Android geri tuşu, bir iş seçme).
- **Taşma sırası:** önce az kullanılanlar (kılavuz, Ekran Alıntısı, klasör bağlantısı, önceki/sonraki çizim, yeni
  çizim, şekiller, metin…). Geri al, yinele, kalem, silgi ve renk hiçbir zaman ☰'ye düşmez. Kesin sıra kodlarken
  önerilir.
- **Değişmeyenler:** "drAW" tutamacı sol uçta, çift dokunuşla katlama sürer; paletler (kalem, silgi, şekil, renk,
  kalınlık, kılavuz, alıntı) açılır palet olarak kalır, 3.–5. kurallara göre gözden geçirilir (tıklayınca açılma, aynı
  anda tek palet, düğmede son seçim ve etkin durum). Yakınlaştırma düğmelerinin çubuğun üstüne çıkması sürer.
- **Tahta / PC modu:** Çubuk iki modda da aynı (aynı düğmeler ve sıra); tahta modu bugünkü gibi yalnız 1,2 kat büyütür.
  ☰ moda göre değil yer kalmayınca çıkar. Bugünkü çubuk (16 düğme) PC'de yaklaşık 940 px, tahtada yaklaşık 1130 px
  (hesap, ölçülmedi); 1920 px tahtada da 1366 px dizüstünde de sığar, ☰ yalnız telefonda ve dar pencerede görünür.
  Bugünkü farklar sürer: Ekran Alıntısı ve klasör bağlantısı yalnız masaüstü uygulamasında; kalınlık değerleri
  tahtada büyük.
- Tahtada ve telefonda (dikey ve yatay) denenir; Playwright'ta geniş (~1600 px) ve dar (~360 px) pencere.
- Not: drAW2D ve drAW3D'de çubuk üstte; tahtada aynı erişim sorunu olabilir, ayrı karar (kullanıcıya önerildi).
- **Yapıldı (2026-11-10):** Dikey çubuk kaldırıldı; çubuk her pencerede altta. Sığmayanlar şu sırayla ☰'ye geçer:
  kılavuz, Ekran Alıntısı, klasör bağlantısı, sonraki çizim, önceki çizim, yeni çizim, metin, şekiller, seç ve taşı,
  kalınlık, önceki renk. Menüde her düğme simge + etiketle; paletli düğmenin paleti satırın altında yerinde açılır.
  Kapanma: ✕, dışarıya dokunma, Esc, Android geri tuşu, bir iş seçme; çubuktaki bir palet açılınca menü kapanır.
  480 px'ten dar ekranda düğmeler 44 px'e iner, kenar payı 8 px olur: 360 px telefonda çubukta drAW, renk, geri al,
  yinele, kalem, silgi ve ☰ kalır. Açık menü ve palet yakınlaştırma düğmelerinin üstünde durur. Palet dar ekranda
  satırlara bölünür (dikey telefonda renk paleti iki satır). Ölçüm: PC 1366 px'te çubuk 835 px, tahtada 1920 px'te
  1001 px (web; masaüstü uygulamasında alıntı ve klasör düğmesiyle biraz daha geniş) — ikisinde de ☰ yok. 760 px
  pencerede 3, yatay telefonda (740 px) 4, dikey telefonda (360 px) 9 düğme menüde.
  Denendi: tip denetimi, `npm test` (282), `guides-ui` / `storage-ui` / `text-ui` (geniş, dar, tahta), alıntı
  (104) ve metin (59) tarayıcı testleri; telefonun Chrome'unda gerçek dokunuşla menü, palet, çizim, geri al, renk.
  Telefon boyutundaki 4 sayfa testi (390×844 ve 844×390'da kılavuz görünürlüğü, bağlı fotoğraf) değişiklikten önce de
  aynı hatayla kırılıyordu; çubukla ilgisiz. Tahtada fiziksel deneme bekliyor.
  Yayın (2026-11-10, kullanıcı izniyle): madematik.com/drAW canlıda (önceden commit'lenmiş yeni simgeyle birlikte),
  GitHub sürümü v0.0.9 (apk, deb, AppImage, exe). Yükleme adımı bir kez GitHub'ın geçici 408 hatasıyla düştü,
  yeniden çalıştırınca geçti.
- **Yapıldı (0.0.10, 2026-11-13).** ~~Sonraki sürümde yapılacak (2026-11-10, kullanıcı kararı):~~ ☰ menüsü ya da bir palet açıkken onu kapatmak için
  tuvale yapılan dokunuş çizmesin (bugün kalemle bir nokta çiziyor; paletler de öyle). Kullanıcı: "yeni sürüme
  geçirecek olursak değiştirirsin." Yeni sürüm çıkarılmadan önce bu iş yapılır.
  Aynı kural çizimler paneli için de (2026-11-10, kullanıcı isteği): panel açıkken tuvale dokunmak paneli kapatıyor
  (`DrawingsPanel`, tuvalde `pointerdown`); kapatan bu dokunuş da çizmesin. Kullanıcı: "çizimler penceresi kapanırken
  çizim yapmayacak şekilde düzenleyelim" — sonraki sürümden önce, menü/palet işiyle birlikte.

## Hakkında penceresi (2026-11-10, kullanıcı kararı; drAW'da 0.0.10'da uygulandı)

**Yer (2026-11-13, kullanıcı kararı):** "hakkında mobilde üç çizginin en sonunda pc ve tahtada çizimler panelinin üstünde
ÇİZİMLER yazısının sağında bir yerlerde icon olarak bulunsun." ☰ her zaman görünür yapılmadı; menü olan her ekranda
(telefon, dar pencere) Hakkında menünün son satırıdır, panel başlığındaki ⓘ her ekranda vardır. `src/ui/AboutDialog.ts`.

**Yeni yer (yerelde, 2026-12-25, kullanıcı kararı):** "çizim panelindeki hakkında butonunu alt panelde en sağa alalım.
geniş ekranda en sağda dursun. dar ekranda ☰ menüsüne ilk olarak o girsin." Çizimler panelindeki ⓘ ve menünün ayrı
Hakkında satırı kaldırıldı; ⓘ artık alt çubuğun en sağındaki düğme (`ToolbarPanel`), taşma sırasında ilk (çubuktaki sırası
gereği menüde yine son satır). `guides-ui` testi: geniş pencerede en sağda, dar pencerede ☰ menüsünde, tek Hakkında düğmesi.
Denendi: `npm test` (Node 333, Playwright 10), yerel Electron'da 1920 px çubuk. Kullanıcı denedi: "hakkında ve şekiller
tamam" (2026-12-25).

**Yakınlaştırma düğmeleri çubukta (yerelde, 2026-12-25, kullanıcı kararı):** "zoom- sıfırlama ve zoom+ butonlarını da
hakkında butonunun soluna alsak ve küçük ekranlarda onlar da takım olarak ☰ menüsüne girse sorun olur mu? böyle çok kopuk
duruyorlar." → "evet uygula, yerelde kalsın" (önerilen iki nokta da kabul: çubuk katlanınca yakınlaştırma da katlanır;
menüde yakınlaştırırken menü açık kalır). Sağ alttaki ayrı kutu ve onun çubuk/panelden kaçma kodu kaldırıldı; üçlü
Hakkında'nın solunda tek grup, menüye Hakkında'dan hemen sonra takım olarak geçer ("Yakınlaştırma" satırı; etiket bir şey
yapmaz). Genişlik: 1920 px'te çubuk 1179 px, tahta büyütmesiyle (1,2) 1414 px, ☰ çıkmıyor. `guides-ui` testi: geniş
pencerede Hakkında'nın hemen solunda, dar pencerede menüde; menüde iki kez Yakınlaş menüyü kapatmaz, etiket bir şey
yapmaz, sıfırla %100'e döner. Denendi: `npm test` (Node 333, Playwright 10), yerel Electron'da gerçek fareyle
Yakınlaş/Sıfırla. Kullanıcı denedi: "sorun yok" (2026-12-25).
- **Menüde alt alta (yerelde, 2026-12-25; kullanıcı: "☰ menüsü içinde zoom butonları alt alta olsa olmaz mı? - Uzaklaştır /
  % 100 Sıfırla / + Yakınlaştır / i Hakkında şeklinde."):** menüde üç ayrı satır (düğme + yazı), hemen altında Hakkında;
  yazıya dokunmak düğmeye basmaktır, menü açık kalır. Çubukta görünüş değişmedi. Düğme adları "Uzaklaştır" /
  "Yakınlaştır" oldu ("Uzaklaş" / "Yakınlaş" idi). `guides-ui`: satır sırası ve alt alta durma, Hakkında altta, yazıyla
  yakınlaştırma ve sıfırlama. Denendi: `npm test` (Node 333, Playwright 10), 760 px, 390 px ve tahta 1000 px menü ekran
  görüntüleri. Kullanıcı denedi: "yakınlaştırma menüsü de tamam" (2026-12-25).

**Renk paletinde yalnız seçili olmayan renkler (yerelde, 2026-12-25; kullanıcı: "Renk paletini de silgi, kalem paletleri
gibi sadeleştirebilir miyiz?" → "evet uygula, yerelde kalsın"):** seçili renk düğmede, palette öteki yedi renk sabit
sırayla; önceki renk paletten gizlenmez (öneri kabul: iki renk birden yer değiştirmesin). Yeni Çizim yine Kırmızı.
`guides-ui`: Kırmızı ve Mavi seçiliyken görünen yedi renk, önceki renk düğmesiyle geri dönüş. Denendi: `npm test`
(Node 333, Playwright 10), yerel Electron'da ekran görüntüsüyle. Kullanıcı denedi: "renk paleti de tamam" (2026-12-25).

Kullanıcı: "Hakkında yardım gibi ayrı pencerede açılsa nasıl olur?" → "tamam öyle yapalım. Diğer kardeşlere de bunu not et
(özellikle hakkında kısmı hepsinde olmalı)." Aile kuralı: drAW, drAW2D, drAW3D, awPDF ve awCELL'in **hepsinde** Hakkında olur.

- **Ayrı küçük pencere:** uygulamanın yardım/diyalog pencereleriyle aynı görünüş (başlık şeridi, ×). Kapanma: ×, dışarıya
  dokunma, Esc, Android geri tuşu.
- **İçerik:** uygulamanın simgesi, adı ve sürümü (`package.json`'dan otomatik), bir satırlık açıklama; mADEMatik Solutions ve
  madematik.com bağlantısı; indirme bağlantısı madematik.com'daki proje sayfasının indirme bölümüne (`https://madematik.com/projelerim/draw#indirmeler`; kullanıcı kararı 2026-11-10); lisans MIT; "İletişim: ademvarol@madematik.com" (seçilebilir düz yazı; e-posta bağlantıları tahtada ve telefonda çoğu zaman bir şey açmaz).
- **Bağlantılar** sistemin tarayıcısında açılır (Electron: `shell.openExternal`; Android: uygulamanın içinde değil, tarayıcıda).
- **Yer:** Dosya menüsünün en altı (drAW2D kararı); Yardım da hem çubukta hem Dosya menüsünde kalır.
- **drAW'a uyarlama (öneri):** drAW'da Dosya menüsü ve yardım penceresi yok. Hakkında, sağ uçtaki ☰ menüsünün en altına
  bir satır olarak girer (çubuk sığdığında ☰ görünmediği için drAW tutamacının yanında ya da çizimler panelinde de bir
  bağlantı düşünülebilir; karar kullanıcıda).

## Google Play yayını (2026-11-16, kullanıcı kararı: drAW, drAW2D, drAW3D ve awCELL şimdiden)

Kullanıcı, awPDF'in üretime geçmesini beklemeden dört uygulamayı da Play'e çıkarmaya karar verdi. Sürüm numarası sıfırlanmaz:
Play yalnız `versionCode`'un (a·10000 + b·100 + c) her yüklemede büyümesini ister; GitHub APK'sını kuranlar aynı imzayla
Play'den güncelleme alabilsin diye mevcut sürümden (0.0.10, kod 10) başlanır.

**Hazırlandı (2026-11-16):** `public/gizlilik.html` (madematik.com/drAW/gizlilik.html), `docs/play/magaza.md` (ad, kısa
ve tam açıklama, kategori, beyan önerileri, 0.0.10 sürüm notu; `node scripts/play/sinirlar.mjs` sınırları denetler),
`docs/play/` simge, öne çıkan görsel, telefon / 7" / 10" tablet ekran görüntüleri (`npm run play:gorseller`). Görsellerdeki ders (Pisagor teoremi) betiğin kendi çizdiği örnektir; betik testlerdeki CDP
yardımcısını kullanır, yeni bağımlılık yok.
İmzalı AAB: v0.0.10 sürüm iş akışının `play-Android` artifact'ı. Dosyalar `~/Belgeler/Play/drAW/` (geçici; kullanıcı silecek).

**Play Console adımları** (awPDF'teki sırayla):
1. Uygulama oluştur: ad "drAW: Akıllı Tahta ve Çizim", dil Türkçe, Uygulama, Ücretsiz.
2. Uygulama bütünlüğü → Uygulama imzalama → "Anahtarı değiştir" → "Bu geliştirici hesabındaki başka bir uygulamayla aynı
   anahtarı kullan" → awPDF (PEPK gerekmez). Doğrulama: SHA-256 `84:F7:8D:F0:…`.
3. Mağaza kaydı ve uygulama içeriği beyanları (`docs/play/magaza.md`).
4. Dahili test: AAB'yi yükle, telefonda Play'den kurup dene.
5. Kapalı test: en az 12 testçi, kesintisiz 14 gün (awPDF'in "awPDF" testçi listesi kullanılır; her uygulamanın 14 günü ayrı).
6. Üretim erişimi başvurusu ve yayın.
