import { Stroke } from "./Stroke";
import { DocumentImage } from "./DocumentImage";
import { TextObject } from "./TextObject";
import { CoordinateAxes } from "./CoordinateAxes";

export class Page {

    private readonly strokes: Stroke[];
    private readonly images: DocumentImage[];
    private readonly texts: TextObject[];
    private readonly axes: CoordinateAxes[];

    constructor() {

        this.strokes = [];
        this.images = [];
        this.texts = [];
        this.axes = [];

    }

    public addStroke(stroke: Stroke): void {

        this.strokes.push(stroke);

    }

    public removeStroke(stroke: Stroke): void {

        const index = this.strokes.indexOf(stroke);

        if (index !== -1) {
            this.strokes.splice(index, 1);
        }

    }

    public replaceStroke(stroke: Stroke, replacements: readonly Stroke[]): void {

        const index = this.strokes.indexOf(stroke);

        if (index !== -1) {
            this.strokes.splice(index, 1, ...replacements);
        }

    }

    public clearStrokes(): void {

        this.strokes.length = 0;
        this.images.length = 0;
        this.texts.length = 0;
        this.axes.length = 0;

    }

    public setStrokes(strokes: readonly Stroke[]): void {

        this.strokes.length = 0;
        this.strokes.push(...strokes);

    }

    public addImage(image: DocumentImage): void {

        this.images.push(image);

    }

    public removeImage(image: DocumentImage): void {

        const index = this.images.indexOf(image);

        if (index !== -1) {
            this.images.splice(index, 1);
        }

    }

    public setImages(images: readonly DocumentImage[]): void {

        this.images.length = 0;
        this.images.push(...images);

    }

    public addText(text: TextObject): void {

        this.texts.push(text);

    }

    public removeText(text: TextObject): void {

        const index = this.texts.indexOf(text);

        if (index !== -1) {
            this.texts.splice(index, 1);
        }

    }

    public setTexts(texts: readonly TextObject[]): void {

        this.texts.length = 0;
        this.texts.push(...texts);

    }

    public addAxes(axes: CoordinateAxes): void {

        this.axes.push(axes);

    }

    public removeAxes(axes: CoordinateAxes): void {

        const index = this.axes.indexOf(axes);

        if (index !== -1) {
            this.axes.splice(index, 1);
        }

    }

    public setAxes(axes: readonly CoordinateAxes[]): void {

        this.axes.length = 0;
        this.axes.push(...axes);

    }

    public getAxes(): readonly CoordinateAxes[] {

        return this.axes;

    }

    /** Çizgi, resim, yazı ve eksen yok. */
    public isEmpty(): boolean {

        return this.strokes.length === 0 && this.images.length === 0 && this.texts.length === 0 &&
            this.axes.length === 0;

    }

    public getTexts(): readonly TextObject[] {

        return this.texts;

    }

    public getImages(): readonly DocumentImage[] {

        return this.images;

    }

    public getStrokes(): readonly Stroke[] {

        return this.strokes;

    }

}
