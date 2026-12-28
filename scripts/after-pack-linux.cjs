// electron-builder afterPack: Linux paketlerindeki Electron kitaplıklarını Debian kurallarına uydurur
// (lintian, 2026-12-28): paylaşılan kitaplıklar çalıştırılabilir olmamalı (0644) ve hata ayıklama
// simgeleri soyulmalı (Electron'un libvulkan.so.1'i soyulmamış geliyor); deb'e giren telif dosyası
// (build/linux/copyright) 0644 olmalı, yerel umask 002 onu 0664 yapıyor. Yalnız Linux'ta çalışır.
const { readdirSync, chmodSync } = require("node:fs");
const { join } = require("node:path");
const { execFileSync } = require("node:child_process");

exports.default = async function afterPack(context) {
  if (context.electronPlatformName !== "linux") return;
  chmodSync(join(context.packager.info.projectDir, "build/linux/copyright"), 0o644);
  const dir = context.appOutDir;
  for (const name of readdirSync(dir)) {
    if (!/\.so(\.\d+)*$/.test(name)) continue;
    const file = join(dir, name);
    chmodSync(file, 0o644);
    execFileSync("strip", ["--strip-unneeded", file]);
  }
};
