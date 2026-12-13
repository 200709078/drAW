// Açık bir ☰ menüsü, palet ya da çizimler paneli varken tuvale yapılan dokunuş yalnız onu kapatır, çizmez
// (2026-11-13). Pencerenin yakalama aşamasında, tuvalin ve araçların dinleyicilerinden önce durdurulur; aynı temasın
// hareketi ve bırakılışı da tuvale ulaşmaz. Bu temas sürerken gelen öteki parmaklar da yutulur (ör. kapatırken iki
// parmakla yakınlaştırma çizgi bırakmasın).

export function installCanvasTapGuard(
    canvas: HTMLCanvasElement,
    somethingOpen: () => boolean,
    closeEverything: () => void
): void {

    const swallowedPointers = new Set<number>();

    window.addEventListener("pointerdown", (event) => {
        // Bırakılışı pencere dışında kalmış eski bir temas yeni basışı engellemesin.
        swallowedPointers.delete(event.pointerId);

        if (event.target !== canvas || (swallowedPointers.size === 0 && !somethingOpen())) {
            return;
        }

        closeEverything();
        swallowedPointers.add(event.pointerId);
        event.stopImmediatePropagation();
        event.preventDefault();
    }, true);

    for (const type of ["pointermove", "pointerup", "pointercancel"] as const) {
        window.addEventListener(type, (event) => {
            if (!swallowedPointers.has(event.pointerId)) {
                return;
            }

            if (type !== "pointermove") {
                swallowedPointers.delete(event.pointerId);
            }

            event.stopImmediatePropagation();
        }, true);
    }

    window.addEventListener("blur", () => swallowedPointers.clear());

}
