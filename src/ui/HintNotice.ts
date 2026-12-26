// Bir kez gösterilen kısa ipucu (ilk Sihirli Kalem çizgisinde ok ucu ipucu; kullanıcı kararı 2026-12-26). Görülünce
// cihaza işaret yazılır, bir daha çıkmaz. Kaybolması CSS animasyonuyla; zamanlayıcı yok.

export function showHintOnce(key: string, text: string): void {

    if (typeof document === "undefined" || typeof localStorage === "undefined") {
        return;
    }

    try {
        if (localStorage.getItem(key) !== null) {
            return;
        }

        localStorage.setItem(key, "1");
    } catch {
        return;
    }

    const notice = document.createElement("div");
    notice.className = "hint-notice";
    notice.setAttribute("role", "status");
    notice.textContent = text;
    notice.addEventListener("animationend", () => notice.remove());
    document.body.appendChild(notice);

}
