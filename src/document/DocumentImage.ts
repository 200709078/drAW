/**
 * Resmin kutusunu nasıl doldurduğu. `fill`: kutuya gerilir (eski davranış; kutu zaten resmin oranındadır).
 * `contain`: oran korunur, kutunun ortasına sığdırılır — bağlı klasör fotoğrafının çerçevesi her fotoğrafta aynı boyda
 * kalsın diye (geniş fotoğrafın üstünde ve altında boşluk kalır).
 */
export type ImageFit = "fill" | "contain";

/**
 * Kenarlardan gizlenen pay, çerçevenin eni/boyuna oranla (0–1). Çerçeve (x, y, en, boy) fotoğrafın yerleşimini belirler;
 * kırpma onun üstünde bir penceredir: fotoğrafı küçültmeden kenarlarını gizler (kullanıcı isteği 2026-12-21). Köşeden
 * boyutlandırma çerçeveyi ölçekler, oranlar aynı kaldığı için kırpma da birlikte ölçeklenir.
 */
export type ImageCrop = { top: number; right: number; bottom: number; left: number };

export const NO_CROP: Readonly<ImageCrop> = Object.freeze({ top: 0, right: 0, bottom: 0, left: 0 });

export type ImageRect = { x: number; y: number; width: number; height: number };

export class DocumentImage {

    // Oturum içi kimlik, geçmiş kopyalarında korunur; çizim dosyasına yazılmaz.
    private readonly id: symbol;
    private readonly dataUrl: string;
    private x: number;
    private y: number;
    private width: number;
    private height: number;
    private readonly fit: ImageFit;
    private crop: ImageCrop;

    constructor(
        dataUrl: string,
        x: number,
        y: number,
        width: number,
        height: number,
        id: symbol = Symbol("image"),
        fit: ImageFit = "fill",
        crop: Readonly<ImageCrop> = NO_CROP
    ) {

        this.id = id;
        this.fit = fit;
        this.crop = { ...crop };
        this.dataUrl = dataUrl;
        this.x = x;
        this.y = y;
        this.width = width;
        this.height = height;

    }

    public getId(): symbol {

        return this.id;

    }

    public getDataUrl(): string {

        return this.dataUrl;

    }

    public getX(): number {

        return this.x;

    }

    public getY(): number {

        return this.y;

    }

    public getWidth(): number {

        return this.width;

    }

    public getHeight(): number {

        return this.height;

    }

    public getFit(): ImageFit {

        return this.fit;

    }

    public getCrop(): ImageCrop {

        return { ...this.crop };

    }

    public setCrop(crop: Readonly<ImageCrop>): void {

        const clamp = (value: number): number => Number.isFinite(value) ? Math.max(0, Math.min(value, 1)) : 0;
        let top = clamp(crop.top);
        let bottom = clamp(crop.bottom);
        let left = clamp(crop.left);
        let right = clamp(crop.right);

        // Karşılıklı paylar çerçevenin tamamını kapatamaz.
        if (top + bottom > 0.999) {
            const scale = 0.999 / (top + bottom);
            top *= scale;
            bottom *= scale;
        }

        if (left + right > 0.999) {
            const scale = 0.999 / (left + right);
            left *= scale;
            right *= scale;
        }

        this.crop = { top, right, bottom, left };

    }

    public isCropped(): boolean {

        return this.crop.top > 0 || this.crop.right > 0 || this.crop.bottom > 0 || this.crop.left > 0;

    }

    /** Görünen kısım: çerçeveden kırpma payları çıkarılınca kalan dikdörtgen. Seçim, dokunma ve silgi buna bakar. */
    public getVisibleRect(): ImageRect {

        const x = this.x + this.width * this.crop.left;
        const y = this.y + this.height * this.crop.top;

        return {
            x,
            y,
            width: this.width * (1 - this.crop.left - this.crop.right),
            height: this.height * (1 - this.crop.top - this.crop.bottom)
        };

    }

    /** Resmin kutu içinde çizildiği dikdörtgen (doğal boyutuna göre). */
    public drawRect(naturalWidth: number, naturalHeight: number): ImageRect {

        if (this.fit === "fill" || naturalWidth <= 0 || naturalHeight <= 0 || this.width <= 0 || this.height <= 0) {
            return { x: this.x, y: this.y, width: this.width, height: this.height };
        }

        const scale = Math.min(this.width / naturalWidth, this.height / naturalHeight);
        const width = naturalWidth * scale;
        const height = naturalHeight * scale;

        return { x: this.x + (this.width - width) / 2, y: this.y + (this.height - height) / 2, width, height };

    }

    public setGeometry(x: number, y: number, width: number, height: number): void {

        this.x = x;
        this.y = y;
        this.width = width;
        this.height = height;

    }

    public hitTest(x: number, y: number, padding: number = 0): boolean {

        const visible = this.getVisibleRect();

        return x >= visible.x - padding && x <= visible.x + visible.width + padding &&
            y >= visible.y - padding && y <= visible.y + visible.height + padding;

    }

    public translate(deltaX: number, deltaY: number): void {

        this.x += deltaX;
        this.y += deltaY;

    }

}
