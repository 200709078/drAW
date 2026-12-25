import { CanvasManager } from "../core/CanvasManager";
import { PointerManager } from "../core/PointerManager";
import { ToolManager } from "../core/ToolManager";

import { DrawingContext } from "../models/DrawingContext";

import { Document } from "../document/Document";

import { DocumentRenderer } from "../renderers/DocumentRenderer";

import { PenTool } from "../tools/PenTool";
import { EraserTool } from "../tools/EraserTool";
import { HighlighterTool } from "../tools/HighlighterTool";
import { MagicPenTool } from "../tools/MagicPenTool";
import { SelectionTool } from "../tools/SelectionTool";
import { PartialEraserTool } from "../tools/PartialEraserTool";
import { TextTool } from "../tools/TextTool";
import { CoordinatePlaneTool } from "../tools/CoordinatePlaneTool";
import { HistoryManager } from "./HistoryManager";
import { QuickCaptureController } from "../capture/QuickCaptureController";
import { getQuickCaptureBridge } from "../capture/QuickCaptureBridge";
import { AutoSaveManager } from "../autosave/AutoSaveManager";
import { ThumbnailGenerator } from "../autosave/ThumbnailGenerator";
import { DrawingRepository } from "../storage/DrawingRepository";
import { createStorageProvider } from "../storage/createStorageProvider";
import { ThumbnailStorageDecorator } from "../storage/ThumbnailStorageDecorator";
import { LinkedPhotoManager } from "../photos/LinkedPhotoManager";
import { getLineProfile } from "../platform/DeviceProfile";

export class ManagerContainer {

    private readonly canvasManager: CanvasManager;
    private readonly toolManager: ToolManager;
    private readonly pointerManager: PointerManager;
    private readonly penTool: PenTool;
    private readonly eraserTool: EraserTool;
    private readonly highlighterTool: HighlighterTool;
    private readonly magicPenTool: MagicPenTool;
    private readonly selectionTool: SelectionTool;
    private readonly partialEraserTool: PartialEraserTool;
    private readonly textTool: TextTool;
    private readonly coordinatePlaneTool: CoordinatePlaneTool;
    private readonly historyManager: HistoryManager;
    private readonly quickCapture: QuickCaptureController;
    private readonly autoSaveManager: AutoSaveManager;
    private readonly drawingRepository: DrawingRepository;
    private readonly linkedPhotoManager: LinkedPhotoManager;

    private readonly drawingContext: DrawingContext;

    private readonly document: Document;
    private readonly documentRenderer: DocumentRenderer;

    constructor() {

        // Canvas
        this.canvasManager = new CanvasManager();

        // Drawing Context
        this.drawingContext = new DrawingContext(
            this.canvasManager.getCanvas(),
            this.canvasManager.getContext()
        );

        // Document
        this.document = new Document();
        this.historyManager = new HistoryManager(this.document);

        // Auto Save
        this.drawingRepository = new DrawingRepository(
            new ThumbnailStorageDecorator(
                createStorageProvider(),
                new ThumbnailGenerator()
            )
        );
        this.autoSaveManager = new AutoSaveManager(
            this.drawingRepository,
            this.document,
            this.historyManager
        );

        // Renderer
        const lineProfile = getLineProfile();
        this.documentRenderer = new DocumentRenderer(
            this.drawingContext,
            this.document,
            lineProfile
        );

        this.canvasManager.addResizeListener(() => {
            this.documentRenderer.render();
        });

        // Tool Manager
        this.toolManager = new ToolManager();

        // Pointer Manager
        this.pointerManager = new PointerManager(
            this.canvasManager.getCanvas(),
            this.toolManager,
            this.drawingContext.getViewport()
        );

        this.drawingContext.getViewport().addChangeListener(() => {
            this.documentRenderer.render();
        });

        // Varsayılan araç
        this.penTool = new PenTool(
            this.drawingContext,
            this.document,
            this.documentRenderer,
            this.historyManager
        );
        this.eraserTool = new EraserTool(
            this.drawingContext,
            this.document,
            this.documentRenderer,
            this.historyManager,
            lineProfile
        );
        this.highlighterTool = new HighlighterTool(
            this.drawingContext,
            this.document,
            this.documentRenderer,
            this.historyManager
        );
        this.magicPenTool = new MagicPenTool(
            this.drawingContext,
            this.document,
            this.documentRenderer,
            this.historyManager,
            lineProfile
        );
        this.selectionTool = new SelectionTool(
            this.drawingContext,
            this.document,
            this.documentRenderer,
            this.historyManager
        );
        this.partialEraserTool = new PartialEraserTool(
            this.drawingContext,
            this.document,
            this.documentRenderer,
            this.historyManager,
            lineProfile
        );
        this.textTool = new TextTool(
            this.drawingContext,
            this.document,
            this.documentRenderer,
            this.historyManager,
            this.toolManager,
            this.penTool,
            this.selectionTool
        );
        this.quickCapture = new QuickCaptureController(
            this.drawingContext,
            this.document,
            this.documentRenderer,
            this.historyManager,
            this.toolManager,
            this.selectionTool,
            getQuickCaptureBridge()
        );
        this.coordinatePlaneTool = new CoordinatePlaneTool(
            this.drawingContext,
            this.document,
            this.documentRenderer,
            this.historyManager,
            this.toolManager,
            this.selectionTool
        );
        this.linkedPhotoManager = new LinkedPhotoManager(
            this.document,
            this.documentRenderer,
            () => this.autoSaveManager.markDirty()
        );
        this.linkedPhotoManager.setActiveDrawingSource(() => this.autoSaveManager.getActiveDocument()?.getId() ?? null);
        this.linkedPhotoManager.setSelectionTool(this.selectionTool);
        this.linkedPhotoManager.setToolManager(this.toolManager);
        this.linkedPhotoManager.setHistoryManager(this.historyManager);
        this.selectionTool.setPhotoNavigator(this.linkedPhotoManager);
        this.partialEraserTool.setImageProtection((image) => this.linkedPhotoManager.isLinkedHolder(image));
        this.toolManager.setTool(this.penTool);

    }

    public getCanvasManager(): CanvasManager {

        return this.canvasManager;

    }

    public getDrawingContext(): DrawingContext {

        return this.drawingContext;

    }

    public getDocument(): Document {

        return this.document;

    }

    public getDocumentRenderer(): DocumentRenderer {

        return this.documentRenderer;

    }

    public getToolManager(): ToolManager {

        return this.toolManager;

    }

    public getPointerManager(): PointerManager {

        return this.pointerManager;

    }

    public getPenTool(): PenTool {

        return this.penTool;

    }

    public getEraserTool(): EraserTool {

        return this.eraserTool;

    }

    public getHighlighterTool(): HighlighterTool {

        return this.highlighterTool;

    }

    public getMagicPenTool(): MagicPenTool {

        return this.magicPenTool;

    }

    public getSelectionTool(): SelectionTool {

        return this.selectionTool;

    }

    public getPartialEraserTool(): PartialEraserTool {

        return this.partialEraserTool;

    }

    public getTextTool(): TextTool {

        return this.textTool;

    }

    public getCoordinatePlaneTool(): CoordinatePlaneTool {

        return this.coordinatePlaneTool;

    }

    public getHistoryManager(): HistoryManager {

        return this.historyManager;

    }

    public getQuickCapture(): QuickCaptureController {

        return this.quickCapture;

    }

    public getAutoSaveManager(): AutoSaveManager {

        return this.autoSaveManager;

    }

    public getDrawingRepository(): DrawingRepository {

        return this.drawingRepository;

    }

    public getPhotoLinkManager(): LinkedPhotoManager {

        return this.linkedPhotoManager;

    }

}
