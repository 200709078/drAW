import { Document } from "../document/Document";
import { DocumentImage, NO_CROP, type ImageCrop } from "../document/DocumentImage";
import { DocumentRenderer } from "../renderers/DocumentRenderer";
import type { HistoryManager } from "../core/HistoryManager";
import type { SelectionTool } from "../tools/SelectionTool";
import type { ToolManager } from "../core/ToolManager";
import type { LinkedPhotoData } from "../types/electron-api";
import { confirmDialog } from "../ui/ConfirmDialog";

const STORAGE_KEY = "draw:photo-link";
const LAST_FOLDER_KEY = "draw:photo-last-folder";
// Bağ kopunca son fotoğrafın adı sağ üstte soluk ve "(bağ yok)" ile kalır (kullanıcı isteği 2026-12-13): dersin son
// sorusunda Yeni Çizim bağı koparır, ad kaybolmasın. Kapatıp açınca da görünür; yeni bir bağ kurulunca silinir.
const LAST_PHOTO_KEY = "draw:photo-last-name";
// Soluk adın klasör yolu ve dosya adı: ada dokununca son fotoğraf yeniden açılır (kullanıcı isteği 2026-12-21). Bu
// anahtardan önce kopmuş bağlarda yol, son bağlanan klasörden (LAST_FOLDER_KEY) bulunur.
const LAST_PHOTO_FILE_KEY = "draw:photo-last-file";
const HOLDER_MARGIN = 16;
// Tutucunun üst boşluğu: seçimin ✕ düğmesine ve sağ üstteki ada yer kalsın (kullanıcı isteği 2026-12-25).
const HOLDER_TOP = 32;
// Sağda Çizimler panelinin açma-kapama oku (40 px) ve önünde 16 px boşluk; panel açık da olsa kapalı da olsa aynı sınır
// (kullanıcı kararı 2026-12-25), paneli açıp kapamak fotoğrafı değiştirmez.
const HOLDER_RIGHT_RESERVE = 40 + 16;

type StoredLink = {
    folderPath: string;
    fileName: string;
};

export type PreparedLinkedPhoto = {
    photo: LinkedPhotoData;
    fileName: string;
    // Yalnız kopmuş bağı yeniden açarken: Yeni Çizim fotoğrafı yerleştirirken bağı bu klasörle kurar.
    folderPath?: string;
};

const ICON_LINK = [
    `<svg xmlns="http://www.w3.org/2000/svg" width="23" height="23" viewBox="0 0 24 24" fill="none"`,
    ` stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">`,
    `<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/>`,
    `<path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>`,
    `</svg>`
].join("");

const ICON_UNLINK = [
    `<svg xmlns="http://www.w3.org/2000/svg" width="23" height="23" viewBox="0 0 24 24" fill="none"`,
    ` stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">`,
    `<path d="m18.84 12.25 1.72-1.71a5 5 0 0 0-7.07-7.07l-1.72 1.71"/>`,
    `<path d="m5.17 11.75-1.72 1.71a5 5 0 0 0 7.07 7.07l1.71-1.71"/>`,
    `<line x1="8" x2="8" y1="2" y2="5"/>`,
    `<line x1="2" x2="5" y1="8" y2="8"/>`,
    `<line x1="16" x2="16" y1="19" y2="22"/>`,
    `<line x1="19" x2="22" y1="16" y2="16"/>`,
    `</svg>`
].join("");

export class LinkedPhotoManager {

    private readonly drawingDocument: Document;
    private readonly documentRenderer: DocumentRenderer;
    private readonly onDocumentChanged: () => void;

    private selectionTool: SelectionTool | null;
    private toolManager: ToolManager | null;
    private linkButton: HTMLButtonElement | null;
    private readonly statusElement: HTMLDivElement;
    // Bağ kendiliğinden kopunca birkaç saniye görünen kısa not (ilk gerektiğinde oluşturulur).
    private noticeElement: HTMLDivElement | null;

    private folderPath: string | null;
    private lastFolderPath: string | undefined;
    private fileName: string | null;
    private holder: DocumentImage | null;
    // Kenardan kırpılmış fotoğrafların kırpması, klasör + dosya adına göre (uygulama açık kaldıkça). Önceki bir
    // fotoğrafa dönünce kırpması geri gelir; ilk kez gelen fotoğraf tam görünür (kullanıcı kararı 2026-12-21).
    private readonly crops = new Map<string, ImageCrop>();
    // Tutucu bu oturumda hiç eklendiyse true; geri yüklenen bağda false başlar.
    private holderEverAdded: boolean;
    // Tutucunun bulunduğu kayıt. Başka kayıt açıkken tutucu "ayrık"tır: bağ sürer,
    // sayfada olmaması silinme sayılmaz ve Yeni Çizim sıradaki fotoğrafla devam eder.
    private holderDrawingId: string | null;
    private detached: boolean;
    private activeDrawingId: () => string | null;
    private busy: boolean;
    // Önceki bağ veya sayfa için başlamış dosya işlemlerini geçersiz kılar.
    private linkRevision: number;
    private preparedNewDrawingRevision: number | null;
    private suppressValidation: boolean;
    private navState: { prev: boolean; next: boolean };
    // Kopmuş bağın son fotoğrafı yeni çizimde açılacaksa Yeni Çizim akışı (ToolbarPanel) onu buradan alır.
    private newDrawingRunner: (() => Promise<void>) | null;
    private pendingReopen: { prepared: PreparedLinkedPhoto; revision: number } | null;

    constructor(
        drawingDocument: Document,
        documentRenderer: DocumentRenderer,
        onDocumentChanged: () => void
    ) {

        this.drawingDocument = drawingDocument;
        this.documentRenderer = documentRenderer;
        this.onDocumentChanged = onDocumentChanged;
        this.selectionTool = null;
        this.toolManager = null;
        this.linkButton = null;
        this.statusElement = document.createElement("div");
        this.statusElement.className = "link-status";
        this.statusElement.hidden = true;
        this.statusElement.addEventListener("click", (event) => {
            if (this.statusElement.classList.contains("link-status--reopen")) {
                event.preventDefault();
                event.stopPropagation();
                void this.reopenLastPhoto();
            }
        });
        this.statusElement.addEventListener("keydown", (event) => {
            if ((event.key === "Enter" || event.key === " ") &&
                this.statusElement.classList.contains("link-status--reopen")) {
                event.preventDefault();
                void this.reopenLastPhoto();
            }
        });
        document.body.appendChild(this.statusElement);
        this.noticeElement = null;
        this.folderPath = null;
        this.lastFolderPath = undefined;
        this.fileName = null;
        this.holder = null;
        this.holderEverAdded = false;
        this.holderDrawingId = null;
        this.detached = false;
        this.activeDrawingId = () => null;
        this.busy = false;
        this.linkRevision = 0;
        this.preparedNewDrawingRevision = null;
        this.suppressValidation = false;
        this.navState = { prev: false, next: false };
        this.newDrawingRunner = null;
        this.pendingReopen = null;

    }

    /** Yeni Çizim düğmesinin işi (kaydet, temizle, fotoğrafı yerleştir); kopmuş bağı yeni çizimde açmak için. */
    public setNewDrawingRunner(runner: () => Promise<void>): void {

        this.newDrawingRunner = runner;

    }

    public setSelectionTool(selectionTool: SelectionTool): void {

        this.selectionTool = selectionTool;

    }

    public setToolManager(toolManager: ToolManager): void {

        this.toolManager = toolManager;

    }

    public setActiveDrawingSource(activeDrawingId: () => string | null): void {

        this.activeDrawingId = activeDrawingId;

    }

    public setHistoryManager(historyManager: HistoryManager): void {

        // Tutucu kendi çiziminde silinince bağı sessizce kopar (buton eski haline döner).
        // Geri yüklenmiş ama bu oturumda hiç tutucu eklenmemiş bağa dokunulmaz.
        historyManager.addChangeListener((change) => {
            if (change === "reset") {
                this.linkRevision++;
            }

            if (!this.isLinked() || !this.holderEverAdded) {
                return;
            }

            if (change === "reset") {
                // Yeni Çizim sırasında tutucuyu placePreparedPhoto yerleştirir.
                if (!this.suppressValidation) {
                    this.reattachHolder();
                }
            } else if (this.detached) {
                return;
            } else if (change === "undo" || change === "redo") {
                this.restoreHolderAfterHistory();
            } else if (!this.suppressValidation && !this.holderOnPage()) {
                this.unlinkDeleted();
            }
        });

    }

    // Başka kayıt açılınca bağ korunur; tutucunun kaydına dönülünce fotoğraf yeniden tanınır.
    private reattachHolder(): void {

        const holder = this.holder;

        if (holder === null || this.holderOnPage()) {
            this.detached = false;
            return;
        }

        const drawingId = this.activeDrawingId();
        const restored = drawingId !== null && drawingId === this.holderDrawingId
            ? this.drawingDocument.getCurrentPage().getImages()
                .find((image) => image.getDataUrl() === holder.getDataUrl())
            : undefined;

        if (restored === undefined) {
            this.detached = true;
        } else {
            this.holder = restored;
            this.detached = false;
        }

        this.selectionTool?.refreshOverlays();

    }

    // Tutucu kendi çiziminde değilse silinmiş sayılır.
    private holderDeleted(): boolean {

        return this.holderEverAdded && !this.detached && !this.holderOnPage();

    }

    public isAvailable(): boolean {

        return window.drAWDesktop?.photoFolder !== undefined;

    }

    public isLinked(): boolean {

        return this.folderPath !== null && this.fileName !== null;

    }

    public attachButton(button: HTMLButtonElement): void {

        this.linkButton = button;
        button.addEventListener("click", () => {
            void this.toggle();
        });
        this.refreshButton();

    }

    public isLinkedHolder(candidate: unknown): boolean {

        return this.isLinked() &&
            candidate instanceof DocumentImage &&
            this.holder !== null &&
            candidate === this.holder &&
            this.holderOnPage();

    }

    // direction: -1 önceki fotoğraf, +1 sonraki fotoğraf.
    public canStepPhoto(direction: 1 | -1): boolean {

        if (this.detached) {
            return false;
        }

        return direction === 1 ? this.navState.next : this.navState.prev;

    }

    public requestStepPhoto(direction: 1 | -1): void {

        void this.stepPhoto(direction);

    }

    public async restore(): Promise<void> {

        if (this.busy || this.isLinked()) {
            return;
        }

        const stored = this.readStoredLink();

        if (stored === null || !this.isAvailable()) {
            return;
        }

        const revision = ++this.linkRevision;
        const files = await this.listPhotos(stored.folderPath);

        if (revision !== this.linkRevision) {
            return;
        }

        if (files === null) {
            return;
        }

        const index = files.indexOf(stored.fileName);

        // Son fotoğraftaysak veya dosya yoksa bağ kurulmaz; son fotoğrafın adı soluk kalır (dokununca yeniden açılır).
        if (index === -1 || index + 1 >= files.length) {
            this.clearStoredLink();
            this.writeLastPhoto(this.photoLabel(stored.folderPath, stored.fileName), stored);
            this.refreshButton();

            return;
        }

        // Açılışta bağlı kalınmışsa son fotoğraftan sonrakini otomatik ekle.
        const nextName = files[index + 1];
        const photo = await this.readPhoto(stored.folderPath, nextName);

        if (revision !== this.linkRevision) {
            return;
        }

        // Açılışta çizim boş gelir; yine de dolu bir sayfanın üstüne fotoğraf konmaz.
        if (photo === null || !this.currentPageIsEmpty()) {
            return;
        }

        this.folderPath = stored.folderPath;
        this.fileName = nextName;
        this.writeStoredLink();

        if (this.toolManager !== null && this.selectionTool !== null) {
            this.toolManager.setTool(this.selectionTool);
        }
        this.addHolder(photo, true);

        await this.refreshNavState();
        this.selectionTool?.refreshOverlays();
        this.refreshButton();

    }

    public async toggle(): Promise<void> {

        if (this.busy) {
            return;
        }

        if (this.isLinked()) {
            this.unlink();

            return;
        }

        await this.link();

    }

    // Yeni çizim öncesi çağrılır: bağı doğrular, sıradaki fotoğrafı
    // yükleyip döndürür. null: fotoğrafsız devam et; undefined: geçiş iptal edildi.
    public async prepareNewDrawing(): Promise<PreparedLinkedPhoto | null | undefined> {

        const reopen = this.pendingReopen;
        this.pendingReopen = null;

        if (reopen !== null) {
            // Etikete dokunulduktan sonra başka bir bağ kurulduysa ya da bağ işi başladıysa geçiş iptal.
            if (this.isLinked() || reopen.revision !== this.linkRevision) {
                return undefined;
            }

            this.preparedNewDrawingRevision = this.linkRevision;

            return reopen.prepared;
        }

        // Bu oturumda tutucu kendi çizimine eklendiyse yokluğu silinme sayılır.
        if (this.holderDeleted()) {
            this.unlinkDeleted();
        }

        const revision = this.linkRevision;
        this.preparedNewDrawingRevision = revision;

        if (!this.isLinked() || this.folderPath === null || this.fileName === null) {
            return null;
        }

        const folderPath = this.folderPath;
        const fileName = this.fileName;
        const files = await this.listPhotos(folderPath);

        if (!this.isPreparedNewDrawingCurrent(revision)) {
            this.cancelPreparedNewDrawing();
            return undefined;
        }

        if (files === null) {
            this.cancelPreparedNewDrawing();
            await this.showFolderAccessError();

            return undefined;
        }

        const currentIndex = files.indexOf(fileName);

        if (currentIndex === -1) {
            this.unlink();
            const unlinkedRevision = this.linkRevision;
            this.preparedNewDrawingRevision = unlinkedRevision;
            await this.showInfo(
                "Fotoğraf Bulunamadı",
                "Bağlı fotoğraf klasörde bulunamadığı için klasör bağı koparıldı."
            );

            if (!this.isPreparedNewDrawingCurrent(unlinkedRevision)) {
                this.cancelPreparedNewDrawing();
                return undefined;
            }

            return null;
        }

        const nextIndex = currentIndex + 1;

        if (nextIndex >= files.length) {
            return null;
        }

        const nextName = files[nextIndex];
        const photo = await this.readPhoto(folderPath, nextName);

        if (!this.isPreparedNewDrawingCurrent(revision)) {
            this.cancelPreparedNewDrawing();
            return undefined;
        }

        if (photo === null) {
            this.cancelPreparedNewDrawing();
            await this.showInfo(
                "Fotoğraf Okunamadı",
                `"${nextName}" açılamadı. Klasör bağlantısı ve mevcut çizim korundu. Yeniden deneyin.`
            );

            return undefined;
        }

        // Bağı ancak mevcut çizim başarıyla kaydedilip yeni çizime geçilince ilerlet.
        return { photo, fileName: nextName };

    }

    public beginPreparedNewDrawing(): boolean {

        if (!this.isPreparedNewDrawingCurrent()) {
            this.cancelPreparedNewDrawing();
            return false;
        }

        // Bağı yalnız sayfanın temizlenip yeni fotoğrafın yerleştirildiği aşamada koru.
        this.suppressValidation = true;

        return true;

    }

    private isPreparedNewDrawingCurrent(revision = this.preparedNewDrawingRevision): boolean {

        return revision !== null && revision === this.preparedNewDrawingRevision &&
            revision === this.linkRevision && !this.holderDeleted();

    }

    public cancelPreparedNewDrawing(): void {

        this.preparedNewDrawingRevision = null;
        this.suppressValidation = false;

        if (this.holderDeleted()) {
            this.unlinkDeleted();
        }

    }

    public placePreparedPhoto(prepared: PreparedLinkedPhoto | null): void {

        this.preparedNewDrawingRevision = null;
        this.suppressValidation = false;

        if (prepared === null) {
            this.unlink();
            return;
        }

        this.rememberCrop();

        if (prepared.folderPath !== undefined) {
            this.folderPath = prepared.folderPath;
            this.writeLastFolder(prepared.folderPath);
        }

        this.fileName = prepared.fileName;
        this.writeStoredLink();
        if (this.toolManager !== null && this.selectionTool !== null) {
            this.toolManager.setTool(this.selectionTool);
        }
        this.addHolder(prepared.photo, true);
        void this.refreshNavState().then(() => this.selectionTool?.refreshOverlays());
        this.refreshButton();

    }

    private async link(): Promise<void> {

        const bridge = window.drAWDesktop?.photoFolder;

        if (bridge === undefined) {
            return;
        }

        this.busy = true;

        const revision = ++this.linkRevision;

        try {
            const selection = await bridge.selectPhoto(this.readLastFolder());

            if (revision !== this.linkRevision) {
                return;
            }

            if (selection === null) {
                return;
            }

            const photo = await this.readPhoto(selection.folderPath, selection.fileName);

            if (revision !== this.linkRevision) {
                return;
            }

            if (photo === null) {
                await this.showInfo(
                    "Fotoğraf Okunamadı",
                    `"${selection.fileName}" açılamadı.`
                );

                return;
            }

            this.folderPath = selection.folderPath;
            this.fileName = selection.fileName;
            this.writeStoredLink();
            this.writeLastFolder(selection.folderPath);

            if (this.toolManager !== null && this.selectionTool !== null) {
                this.toolManager.setTool(this.selectionTool);
            }
            this.addHolder(photo, true);

            await this.refreshNavState();
            this.selectionTool?.refreshOverlays();
            this.refreshButton();
        } finally {
            this.busy = false;
        }

    }

    private unlink(): void {

        if (this.folderPath !== null && this.fileName !== null) {
            // Son fotoğraf yeniden açılırsa aynı oturumdaki kırpması geri gelir.
            this.rememberCrop();
            this.writeLastPhoto(this.photoLabel(this.folderPath, this.fileName),
                { folderPath: this.folderPath, fileName: this.fileName });
        }

        this.linkRevision++;
        this.preparedNewDrawingRevision = null;
        this.folderPath = null;
        this.fileName = null;
        this.holderEverAdded = false;
        this.holderDrawingId = null;
        this.detached = false;
        this.suppressValidation = false;
        this.clearStoredLink();
        this.navState = { prev: false, next: false };
        this.refreshButton();
        this.selectionTool?.refreshOverlays();

    }

    // Tutucu kendi çiziminde silinince (silgi, seçip silme, Temizle) bağ kopar ve bunu kısa bir notla söyler.
    private unlinkDeleted(): void {

        this.unlink();
        this.showNotice("Fotoğraf silindiği için klasör bağı koptu.");

    }

    private showNotice(message: string): void {

        if (this.noticeElement === null) {
            const notice = document.createElement("div");
            notice.className = "link-notice";
            notice.setAttribute("role", "status");
            notice.hidden = true;
            // Görünme süresini CSS animasyonu belirler; bitince gizlenir.
            notice.addEventListener("animationend", () => {
                notice.hidden = true;
                notice.classList.remove("link-notice--visible");
            });
            document.body.appendChild(notice);
            this.noticeElement = notice;
        }

        const notice = this.noticeElement;
        notice.textContent = message;
        notice.hidden = false;
        // Animasyonu baştan başlat (art arda iki not).
        notice.classList.remove("link-notice--visible");
        void notice.offsetWidth;
        notice.classList.add("link-notice--visible");

    }

    /**
     * Bağ kopukken sağ üstteki soluk ada dokunulunca son fotoğrafı yeniden açar ve klasörü yeniden bağlar (kullanıcı
     * isteği 2026-12-21). Şimdiki çizim boşsa fotoğraf ona gelir; değilse Yeni Çizim gibi çizim kaydedilir ve fotoğraf
     * yeni çizimde açılır. Dosya yerinde değilse uyarır, hiçbir şeyi değiştirmez.
     */
    public async reopenLastPhoto(): Promise<void> {

        if (this.busy || this.isLinked() || !this.isAvailable()) {
            return;
        }

        const target = this.readLastPhotoTarget();

        if (target === null) {
            return;
        }

        this.busy = true;
        const revision = ++this.linkRevision;
        let openInNewDrawing = false;

        try {
            const photo = await this.readPhoto(target.folderPath, target.fileName);

            if (revision !== this.linkRevision || this.isLinked()) {
                return;
            }

            if (photo === null) {
                await this.showInfo(
                    "Fotoğraf Bulunamadı",
                    `"${target.fileName}" yerinde değil ya da açılamadı. Klasör Bağla ile yeniden seçebilirsiniz.`
                );

                return;
            }

            if (this.newDrawingRunner !== null && !this.currentPageIsEmpty()) {
                this.pendingReopen = {
                    prepared: { photo, fileName: target.fileName, folderPath: target.folderPath },
                    revision
                };
                openInNewDrawing = true;
            } else {
                await this.linkReopened(target, photo);
            }

            if (openInNewDrawing) {
                // Kayıt sürerken etikete yeniden dokunmak ya da Klasör Bağla bu açılışı bozmasın: meşgul kalınır.
                await this.newDrawingRunner?.();
            }
        } finally {
            // Yeni Çizim başlamadıysa (ör. başka bir geçiş sürüyordu) bekleyen açılış sonrakine kalmasın.
            this.pendingReopen = null;
            this.busy = false;
        }

    }

    /** Kopmuş bağın son fotoğrafını şimdiki (boş) çizime koyar ve klasörü yeniden bağlar. */
    private async linkReopened(target: StoredLink, photo: LinkedPhotoData): Promise<void> {

        this.folderPath = target.folderPath;
        this.fileName = target.fileName;
        this.writeStoredLink();
        this.writeLastFolder(target.folderPath);

        if (this.toolManager !== null && this.selectionTool !== null) {
            this.toolManager.setTool(this.selectionTool);
        }
        this.addHolder(photo, true);

        await this.refreshNavState();
        this.selectionTool?.refreshOverlays();
        this.refreshButton();

    }

    private currentPageIsEmpty(): boolean {

        const page = this.drawingDocument.getCurrentPage();

        return page.getStrokes().length === 0 && page.getImages().length === 0 && page.getTexts().length === 0;

    }

    private async stepPhoto(direction: 1 | -1): Promise<void> {

        if (this.busy || !this.isLinked() || this.detached || this.folderPath === null || this.fileName === null) {
            return;
        }

        if (this.holderDeleted()) {
            this.unlinkDeleted();

            return;
        }

        this.busy = true;

        const revision = this.linkRevision;
        const folderPath = this.folderPath;
        const fileName = this.fileName;

        try {
            const files = await this.listPhotos(folderPath);

            if (revision !== this.linkRevision || !this.holderOnPage()) {
                return;
            }

            if (files === null) {
                await this.showFolderAccessError();

                return;
            }

            const currentIndex = files.indexOf(fileName);

            if (currentIndex === -1) {
                this.unlink();
                await this.showInfo(
                    "Fotoğraf Bulunamadı",
                    "Bağlı fotoğraf klasörde bulunamadığı için klasör bağı koparıldı."
                );

                return;
            }

            const targetIndex = currentIndex + direction;

            if (targetIndex < 0 || targetIndex >= files.length) {
                return;
            }

            const targetName = files[targetIndex];
            const photo = await this.readPhoto(folderPath, targetName);

            if (revision !== this.linkRevision || !this.holderOnPage()) {
                return;
            }

            if (photo === null) {
                await this.showInfo(
                    "Fotoğraf Okunamadı",
                    `"${targetName}" açılamadı.`
                );

                return;
            }

            this.rememberCrop();
            this.fileName = targetName;
            this.writeStoredLink();
            this.replaceHolder(photo);
            await this.refreshNavState();
            this.selectionTool?.refreshOverlays();
            this.refreshButton();
        } finally {
            this.busy = false;
        }

    }

    private addHolder(photo: LinkedPhotoData, selectAfterAdd: boolean): void {

        this.linkRevision++;
        const size = this.holderSize(photo, window.innerHeight / 2);
        const image = new DocumentImage(
            photo.dataUrl,
            HOLDER_MARGIN,
            HOLDER_TOP,
            size.width,
            size.height,
            undefined,
            "contain",
            this.rememberedCrop()
        );

        // Fotoğraf değişimi geçmişe yazılmaz (karar B).
        this.drawingDocument.getCurrentPage().addImage(image);
        this.holder = image;
        this.holderEverAdded = true;
        this.detached = false;
        // markDirty gerekiyorsa kaydı oluşturur; kimlik ondan sonra okunur.
        this.onDocumentChanged();
        this.holderDrawingId = this.activeDrawingId();
        this.documentRenderer.render();

        if (selectAfterAdd && this.selectionTool !== null) {
            this.selectionTool.selectImage(image);
        }

    }

    private replaceHolder(photo: LinkedPhotoData): void {

        this.linkRevision++;
        const previous = this.holder;

        if (previous === null) {
            this.addHolder(photo, true);

            return;
        }

        // Sonraki fotoğraf çerçevenin boyunu alır: ilk yerleştirmedeki ya da kullanıcının boyutlandırdığı.
        const size = this.holderSize(photo, previous.getHeight());
        const image = new DocumentImage(
            photo.dataUrl,
            previous.getX(),
            previous.getY(),
            size.width,
            size.height,
            previous.getId(),
            "contain",
            this.rememberedCrop()
        );

        const page = this.drawingDocument.getCurrentPage();
        page.removeImage(previous);
        page.addImage(image);
        this.holder = image;
        this.holderEverAdded = true;
        this.onDocumentChanged();
        this.documentRenderer.render();

        if (this.selectionTool !== null) {
            this.selectionTool.selectImage(image);
        }

    }

    // Çerçevenin boyu her fotoğrafta aynı kalır (kullanıcı isteği 2026-12-13: Önceki/Sonraki düğmeleri yerinden
    // kaymasın). Genişlik fotoğrafın oranından gelir ama ekranı (iki yanda kenar payıyla) aşamaz; daha geniş fotoğraf
    // bu çerçeveye oranı korunarak sığdırılır (`contain`), üstünde ve altında boşluk kalır.
    private holderSize(photo: LinkedPhotoData, height: number): { width: number; height: number } {

        const aspect = photo.width > 0 && photo.height > 0
            ? photo.width / photo.height
            : 1;
        const maxWidth = Math.max(1, window.innerWidth - HOLDER_MARGIN - HOLDER_RIGHT_RESERVE);
        const size = { width: Math.min(height * aspect, maxWidth), height };

        return size;

    }

    private cropKey(): string | null {

        return this.folderPath !== null && this.fileName !== null ? `${this.folderPath}\n${this.fileName}` : null;

    }

    /** Şimdiki fotoğraftan ayrılmadan önce kırpmasını sakla (kırpılmamışsa eski kaydı sil). */
    private rememberCrop(): void {

        const key = this.cropKey();

        if (key === null || this.holder === null) {
            return;
        }

        if (this.holder.isCropped()) {
            this.crops.set(key, this.holder.getCrop());
        } else {
            this.crops.delete(key);
        }

    }

    private rememberedCrop(): ImageCrop {

        const key = this.cropKey();

        return (key !== null ? this.crops.get(key) : undefined) ?? NO_CROP;

    }

    private restoreHolderAfterHistory(): void {

        const holder = this.holder;

        if (holder === null) {
            return;
        }

        const page = this.drawingDocument.getCurrentPage();
        const restored = page.getImages().find((image) => image.getId() === holder.getId());

        // Fotoğraf ekleme geçmişe yazılmaz; daha eski çizgileri geri almak tutucuyu kaldırmamalı.
        if (restored === undefined) {
            page.addImage(holder);
            return;
        }

        if (restored.getDataUrl() === holder.getDataUrl()) {
            this.holder = restored;
            return;
        }

        // Fotoğraf gezintisi de geçmişin dışında kalır. Geometriyi geri alırken güncel içeriği koru.
        const aspect = holder.getHeight() > 0 ? holder.getWidth() / holder.getHeight() : 1;
        const current = new DocumentImage(
            holder.getDataUrl(),
            restored.getX(),
            restored.getY(),
            restored.getHeight() * aspect,
            restored.getHeight(),
            holder.getId(),
            holder.getFit(),
            restored.getCrop()
        );
        page.setImages(page.getImages().map((image) => image === restored ? current : image));
        this.holder = current;

    }

    private holderOnPage(): boolean {

        if (this.holder === null) {
            return false;
        }

        return this.drawingDocument.getCurrentPage().getImages().includes(this.holder);

    }

    private async refreshNavState(): Promise<void> {

        if (!this.isLinked() || this.folderPath === null || this.fileName === null) {
            this.navState = { prev: false, next: false };

            return;
        }

        const revision = this.linkRevision;
        const folderPath = this.folderPath;
        const fileName = this.fileName;
        const files = await this.listPhotos(folderPath);

        if (revision !== this.linkRevision) {
            return;
        }

        if (files === null) {
            return;
        }

        const index = files.indexOf(fileName);

        if (index === -1) {
            this.navState = { prev: false, next: false };

            return;
        }

        this.navState = { prev: index > 0, next: index < files.length - 1 };

    }

    private async listPhotos(folderPath: string): Promise<string[] | null> {

        try {
            const files = await window.drAWDesktop?.photoFolder?.listPhotos(folderPath);

            return files ?? null;
        } catch (error) {
            console.error("[PhotoLink] Klasör listelenemedi:", error);

            return null;
        }

    }

    private async readPhoto(folderPath: string, fileName: string): Promise<LinkedPhotoData | null> {

        try {
            const photo = await window.drAWDesktop?.photoFolder?.readPhoto(folderPath, fileName);

            return photo ?? null;
        } catch (error) {
            console.error("[PhotoLink] Fotoğraf okunamadı:", error);

            return null;
        }

    }

    private refreshButton(): void {

        const lastPhoto = this.isAvailable() ? this.readLastPhoto() : null;

        if (this.isLinked() && this.folderPath !== null && this.fileName !== null) {
            if (lastPhoto !== null) {
                this.writeLastPhoto(null);
            }

            this.statusElement.textContent = this.photoLabel(this.folderPath, this.fileName);
            this.statusElement.classList.remove("link-status--unlinked");
            this.setReopenable(false);
            this.statusElement.hidden = false;
        } else if (lastPhoto !== null) {
            this.statusElement.textContent = `${lastPhoto} (bağ yok)`;
            this.statusElement.classList.add("link-status--unlinked");
            this.setReopenable(this.readLastPhotoTarget() !== null);
            this.statusElement.hidden = false;
        } else {
            this.setReopenable(false);
            this.statusElement.hidden = true;
        }

        if (this.linkButton === null) {
            return;
        }

        if (!this.isAvailable()) {
            this.linkButton.hidden = true;
            this.linkButton.innerHTML = ICON_LINK;
            this.linkButton.title = "Klasör Bağla";
            this.linkButton.setAttribute("aria-label", "Klasör bağla");

            return;
        }

        this.linkButton.hidden = false;

        if (this.isLinked() && this.folderPath !== null) {
            this.linkButton.innerHTML = ICON_UNLINK;
            // İpucu bağlı klasörü de söyler; erişilebilir ad sabit kalır.
            this.linkButton.title = `Klasör Bağını Kopar (${this.folderName(this.folderPath)})`;
            this.linkButton.setAttribute("aria-label", "Klasör bağını kopar");
        } else {
            this.linkButton.innerHTML = ICON_LINK;
            this.linkButton.title = "Klasör Bağla";
            this.linkButton.setAttribute("aria-label", "Klasör bağla");
        }

    }

    private folderName(folderPath: string): string {

        return folderPath.split(/[/\\]/).filter((part) => part !== "").pop() ?? folderPath;

    }

    private photoLabel(folderPath: string, fileName: string): string {

        return `\\${this.folderName(folderPath)}\\${fileName}`;

    }

    private setReopenable(reopenable: boolean): void {

        this.statusElement.classList.toggle("link-status--reopen", reopenable);

        if (reopenable) {
            this.statusElement.title = "Son fotoğrafı yeniden aç";
            this.statusElement.setAttribute("role", "button");
            this.statusElement.tabIndex = 0;
        } else {
            this.statusElement.removeAttribute("title");
            this.statusElement.removeAttribute("role");
            this.statusElement.removeAttribute("tabindex");
        }

    }

    /** Soluk adın gösterdiği fotoğrafın yolu; ad ile eşleşmiyorsa ya da bulunamıyorsa null. */
    private readLastPhotoTarget(): StoredLink | null {

        const label = this.readLastPhoto();

        if (label === null) {
            return null;
        }

        try {
            const raw = window.localStorage.getItem(LAST_PHOTO_FILE_KEY);
            const parsed: unknown = raw === null ? null : JSON.parse(raw);

            if (typeof parsed === "object" && parsed !== null) {
                const record = parsed as Record<string, unknown>;

                if (typeof record.folderPath === "string" && typeof record.fileName === "string" &&
                    this.photoLabel(record.folderPath, record.fileName) === label) {
                    return { folderPath: record.folderPath, fileName: record.fileName };
                }
            }
        } catch {
            // Bozuk kayıt: son bağlanan klasörden bulmayı dene.
        }

        const folderPath = this.readLastFolder();

        if (folderPath === undefined) {
            return null;
        }

        const prefix = this.photoLabel(folderPath, "");

        return label.startsWith(prefix) && label.length > prefix.length
            ? { folderPath, fileName: label.slice(prefix.length) }
            : null;

    }

    private readLastPhoto(): string | null {

        try {
            return window.localStorage.getItem(LAST_PHOTO_KEY);
        } catch {
            return null;
        }

    }

    private writeLastPhoto(label: string | null, target?: StoredLink): void {

        try {
            if (label === null) {
                window.localStorage.removeItem(LAST_PHOTO_KEY);
                window.localStorage.removeItem(LAST_PHOTO_FILE_KEY);
            } else {
                window.localStorage.setItem(LAST_PHOTO_KEY, label);

                if (target === undefined) {
                    window.localStorage.removeItem(LAST_PHOTO_FILE_KEY);
                } else {
                    window.localStorage.setItem(LAST_PHOTO_FILE_KEY, JSON.stringify(target));
                }
            }
        } catch {
            // Depoya yazılamazsa ad yalnız bu oturumda görünmez; bağ işleri etkilenmez.
        }

    }

    private readStoredLink(): StoredLink | null {

        try {
            const raw = window.localStorage.getItem(STORAGE_KEY);

            if (raw === null) {
                return null;
            }

            const parsed: unknown = JSON.parse(raw);

            if (typeof parsed !== "object" || parsed === null) {
                return null;
            }

            const record = parsed as Record<string, unknown>;

            if (typeof record.folderPath !== "string" || typeof record.fileName !== "string") {
                return null;
            }

            return { folderPath: record.folderPath, fileName: record.fileName };
        } catch {
            return null;
        }

    }

    private writeStoredLink(): void {

        try {
            if (this.folderPath === null || this.fileName === null) {
                return;
            }

            window.localStorage.setItem(STORAGE_KEY, JSON.stringify({
                folderPath: this.folderPath,
                fileName: this.fileName
            }));
        } catch {
            // yok say
        }

    }

    private clearStoredLink(): void {

        try {
            window.localStorage.removeItem(STORAGE_KEY);
        } catch {
            // yok say
        }

    }

    private readLastFolder(): string | undefined {

        if (this.lastFolderPath !== undefined) {
            return this.lastFolderPath;
        }

        try {
            this.lastFolderPath = window.localStorage.getItem(LAST_FOLDER_KEY) ?? undefined;
        } catch {
            // Depoya erişilemiyorsa seçici varsayılan konumunda açılabilir.
        }

        return this.lastFolderPath;

    }

    private writeLastFolder(folderPath: string): void {

        this.lastFolderPath = folderPath;

        try {
            window.localStorage.setItem(LAST_FOLDER_KEY, folderPath);
        } catch {
            // Kayıt başarısız olsa da klasör yolu bu oturum için bellekte kalır.
        }

    }

    private async showFolderAccessError(): Promise<void> {

        await this.showInfo(
            "Klasöre Erişilemedi",
            "Fotoğraf klasörü şu anda okunamıyor. Bağlantı ve mevcut çizim korundu. Klasör erişimini kontrol edip yeniden deneyin."
        );

    }

    private async showInfo(title: string, message: string): Promise<void> {

        await confirmDialog({
            title,
            message,
            confirmLabel: "Tamam",
            cancelLabel: "Kapat"
        });

    }

}
