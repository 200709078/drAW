import type { HistoryManager } from "../../core/HistoryManager";
import type { ToolManager } from "../../core/ToolManager";
import type { DocumentRenderer } from "../../renderers/DocumentRenderer";
import undoIcon from "../../assets/icons/undo.svg";
import redoIcon from "../../assets/icons/redo.svg";
import { createIconButton } from "./buttons";

// Geri Al / Yinele düğmeleri ve Ctrl+Z, Ctrl+Y, Ctrl+Shift+Z (yazarken metin alanının kendi geçmişi kullanılır).

export class HistoryControls {

    public readonly undoButton: HTMLButtonElement;
    public readonly redoButton: HTMLButtonElement;

    private readonly historyManager: HistoryManager;
    private readonly toolManager: ToolManager;
    private readonly documentRenderer: DocumentRenderer;

    constructor(
        historyManager: HistoryManager,
        toolManager: ToolManager,
        documentRenderer: DocumentRenderer
    ) {

        this.historyManager = historyManager;
        this.toolManager = toolManager;
        this.documentRenderer = documentRenderer;

        this.undoButton = createIconButton("Geri Al", undoIcon, { className: "sidebar__history" });
        this.redoButton = createIconButton("Yinele", redoIcon, { className: "sidebar__history" });
        this.undoButton.addEventListener("click", () => this.restore(() => historyManager.undo()));
        this.redoButton.addEventListener("click", () => this.restore(() => historyManager.redo()));

        const refresh = (): void => {
            this.undoButton.disabled = !historyManager.canUndo();
            this.redoButton.disabled = !historyManager.canRedo();
        };
        historyManager.addChangeListener(refresh);
        refresh();

        document.addEventListener("keydown", (event) => {
            const target = event.target;

            if (target instanceof HTMLElement &&
                (target.isContentEditable || target.closest("input, textarea, select") !== null)) {
                return;
            }

            if (!event.ctrlKey && !event.metaKey) {
                return;
            }

            const key = event.key.toLowerCase();
            const isRedo = key === "y" || (key === "z" && event.shiftKey);
            const isUndo = key === "z" && !event.shiftKey;

            if (!isUndo && !isRedo) {
                return;
            }

            event.preventDefault();
            this.restore(isRedo ? () => this.historyManager.redo() : () => this.historyManager.undo());
        });

    }

    private restore(action: () => boolean): void {

        this.toolManager.getActiveTool()?.cancel();

        if (!action()) {
            return;
        }

        this.documentRenderer.clearSelection();
        this.documentRenderer.render();

    }

}
