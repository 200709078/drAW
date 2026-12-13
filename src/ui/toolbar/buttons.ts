// Araç çubuğunun ortak düğme yardımcıları.

export function createIconButton(
    label: string,
    icon: string,
    options: {
        className: string;
        isSelected?: boolean;
        selectedClass?: string;
        onSelect?: () => void;
    }
): HTMLButtonElement {

    const button = document.createElement("button");
    button.type = "button";
    button.className = options.className;

    const img = document.createElement("img");
    img.src = icon;
    img.alt = "";
    img.draggable = false;
    button.appendChild(img);

    button.title = label;
    button.setAttribute("aria-label", label);

    if (options.isSelected !== undefined) {
        button.setAttribute("aria-pressed", String(options.isSelected));
    }

    if (options.selectedClass !== undefined) {
        button.classList.toggle(options.selectedClass, options.isSelected === true);
    }

    if (options.onSelect !== undefined) {
        button.addEventListener("click", options.onSelect);
    }

    return button;

}

/** Grup düğmesi son seçilen seçeneğin simgesini gösterir. */
export function copyButtonIcon(target: HTMLButtonElement, source: HTMLButtonElement): void {

    target.replaceChildren();

    const icon = source.querySelector("img");

    if (icon) {
        const img = document.createElement("img");
        img.src = icon.src;
        img.alt = "";
        img.draggable = false;
        target.appendChild(img);
    } else {
        target.textContent = source.textContent ?? "";
    }

}

/** Bir düğme kümesinde yalnız `selected` seçili görünür (sınıf ve aria-pressed). */
export function markSelected(buttons: Iterable<Element>, selected: Element | null, selectedClass: string): void {

    for (const button of buttons) {
        const isSelected = button === selected;
        button.classList.toggle(selectedClass, isSelected);
        button.setAttribute("aria-pressed", String(isSelected));
    }

}

/** Paletli bir denetimin kabuğu: düğme ve altında açılan palet. */
export function createFlyoutPanel(className: string, label: string): HTMLDivElement {

    const panel = document.createElement("div");
    panel.className = `sidebar__flyout ${className}`;
    panel.hidden = true;
    panel.setAttribute("role", "group");
    panel.setAttribute("aria-label", label);

    return panel;

}

export function createControl(...children: HTMLElement[]): HTMLDivElement {

    const control = document.createElement("div");
    control.className = "sidebar__control";
    control.append(...children);

    return control;

}
