/**
 * Resmin kutusunu nasıl doldurduğu. `fill`: kutuya gerilir (eski davranış; kutu zaten resmin oranındadır).
 * `contain`: oran korunur, kutunun ortasına sığdırılır — bağlı klasör fotoğrafının çerçevesi her fotoğrafta aynı boyda
 * kalsın diye (geniş fotoğrafın üstünde ve altında boşluk kalır).
 */
export type ImageFit = "fill" | "contain";

export class DocumentImage {

    // Oturum içi kimlik, geçmiş kopyalarında korunur; çizim dosyasına yazılmaz.
    private readonly id: symbol;
    private readonly dataUrl: string;
    private x: number;
    private y: number;
    private width: number;
    private height: number;
    private readonly fit: ImageFit;

    constructor(
        dataUrl: string,
        x: number,
        y: number,
        width: number,
        height: number,
        id: symbol = Symbol("image"),
        fit: ImageFit = "fill"
    ) {

        this.id = id;
        this.fit = fit;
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

    /** Resmin kutu içinde çizildiği dikdörtgen (doğal boyutuna göre). */
    public drawRect(naturalWidth: number, naturalHeight: number): { x: number; y: number; width: number; height: number } {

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

        return x >= this.x - padding && x <= this.x + this.width + padding &&
            y >= this.y - padding && y <= this.y + this.height + padding;

    }

    public translate(deltaX: number, deltaY: number): void {

        this.x += deltaX;
        this.y += deltaY;

    }

}
