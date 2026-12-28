# drAW

Sınıfta **akıllı tahtada**, bilgisayarda, tablette ve telefonda ders anlatmak için sade bir
**tahta ve çizim uygulaması**. Pardus ETAP akıllı tahtalarda gerçek derslerde kullanılıyor.

**mADEMatik Solutions** — [madematik.com](https://madematik.com/projelerim/draw)

Kardeşleri: [drAW2D](https://github.com/200709078/drAW2D) (2B geometri ve fonksiyon çizimi),
[drAW3D](https://github.com/200709078/drAW3D) (3B geometri ve cisim açınımları).

## İndir

Uygulamanın son sürümü (bağlantılar her zaman en yeni sürümü indirir):

- **Linux DEB (Pardus, Debian, Ubuntu):** [drAW-linux-amd64.deb](https://github.com/200709078/drAW/releases/latest/download/drAW-linux-amd64.deb)
- **Linux AppImage:** [drAW-linux-x86_64.AppImage](https://github.com/200709078/drAW/releases/latest/download/drAW-linux-x86_64.AppImage)
- **Windows 10/11 (64-bit):** [drAW-win-x64.exe](https://github.com/200709078/drAW/releases/latest/download/drAW-win-x64.exe)
- **Android:** [Google Play](https://play.google.com/store/apps/details?id=com.madematik.draw) ya da [drAW-android.apk](https://github.com/200709078/drAW/releases/latest/download/drAW-android.apk)
- **Web:** [madematik.com/drAW](https://madematik.com/drAW/) (kurulum gerektirmez)

Bütün sürümler, sürüm notları ve SHA-256 değerleri: [Releases](https://github.com/200709078/drAW/releases).

## Pardus'ta kurulum ve kaldırma

```bash
sudo apt install ./drAW-linux-amd64.deb   # kurar; bağımlılıkları depodan tamamlar
sudo apt remove draw                       # kaldırır
sudo apt purge draw                        # kaldırır, paket ayarlarıyla birlikte
```

Paketin adı `draw`, komutu `drAW`; uygulama menüde **Eğitim** altında çıkar. Program
`/opt/drAW` klasörüne kurulur. Yeni sürüm, eskisinin üstüne aynı komutla kurulur.

Çizimler ve ayarlar her kullanıcının kendi klasöründe, `~/.config/drAW` altında tutulur;
paketi kaldırmak bunları silmez. Çizimleri de silmek için bu klasör ayrıca silinir.

## Özellikler

- **Kalemler:** normal kalem, şekilleri düzelten **sihirli kalem** ve fosforlu kalem; 8 renk, 8 kalınlık.
- **Sihirli kalem:** elle çizilen düz çizgi, ok, çember, elips, üçgen, dikdörtgen ve kare düzgün şekle döner;
  dik üçgende diklik sembolü, çemberde merkez noktası da çizilir.
- **Koordinat düzlemi:** hazır x ve y eksenleri ve ızgara; sayılar, dört bölge ya da yalnız birinci bölge.
- **Metin**, iki silgi (dokunduğu yeri ve bütün bir çizgiyi silen), seç ve taşı, geri al ve yinele.
- **Zemin:** düz, kareli, yatay ya da dikey çizgili.
- **Çizimler:** çalışma kendiliğinden kaydedilir; son 30 çizim saklanır.
- **Masaüstünde ayrıca:** resim ve fotoğraf açıp üzerine çizim, klasördeki fotoğraflarda gezinme, ekran alıntısı.
- **Akıllı tahta:** çok dokunuşlu büyük ekranda tahta kipi kendiliğinden seçilir (kalın kalemler, büyük yazılar);
  metin yazarken Pardus ETAP'ın ekran klavyesi (ETA Klavye) açılır.

Reklam yoktur, hesap istemez, hiçbir veri toplamaz; çizimler yalnız cihazda saklanır.

## Geliştirme

Node.js 22 ve üstü gerekir.

```bash
npm ci
npm run dev           # Vite geliştirme sunucusu (tarayıcıda)
npm test              # node --test birim testleri ve Playwright tarayıcı testleri
npm run build         # tür denetimi ve üretim derlemesi (dist/)
npm run electron      # masaüstü uygulaması (Electron; önce build)
npx electron-builder --linux deb   # yerelde Linux paketi (release/; önce build)
```

Sürüm paketleri GitHub Actions ile üretilir (`.github/workflows/release.yml`): Linux paketleri
Ubuntu'da, Windows `.exe` Windows'ta, Android APK imzalı olarak derlenip GitHub sürümüne yüklenir.
Dosya adlarında sürüm yoktur, böylece `releases/latest/download/<ad>` bağlantıları değişmez.

## Lisans

[MIT](LICENSE). Electron ve Chromium'un lisansları kurulu pakette `/opt/drAW/LICENSE.electron.txt`
ve `/opt/drAW/LICENSES.chromium.html` dosyalarındadır.
