import type { DocumentImage } from "../document/DocumentImage";

/** Kırpma sürerken gizlenen kısmın görünürlüğü: nereye kadar kırpıldığı görülsün, ama görünen kısımla karışmasın. */
const CROP_GHOST_ALPHA = 0.25;

/**
 * Resmi çerçevesine göre çizer; kırpılmışsa yalnız görünen kısmı. `ghost` açıksa (kenardan kırpma sürerken) gizlenen
 * kısım soluk çizilir. Tuval ve önizleme (ThumbnailGenerator) aynı yolu kullanır.
 */
export function drawDocumentImage(
    context: CanvasRenderingContext2D,
    element: HTMLImageElement,
    image: DocumentImage,
    ghost: boolean = false
): void {

    const rect = image.drawRect(element.naturalWidth, element.naturalHeight);

    if (!image.isCropped()) {
        context.drawImage(element, rect.x, rect.y, rect.width, rect.height);

        return;
    }

    if (ghost) {
        context.save();
        context.globalAlpha *= CROP_GHOST_ALPHA;
        context.drawImage(element, rect.x, rect.y, rect.width, rect.height);
        context.restore();
    }

    const visible = image.getVisibleRect();

    context.save();
    context.beginPath();
    context.rect(visible.x, visible.y, visible.width, visible.height);
    context.clip();
    context.drawImage(element, rect.x, rect.y, rect.width, rect.height);
    context.restore();

}
