export interface ActiveMarkerClasses {
    marker: string;
    moving: string;
    marked: string;
}

interface Offset {
    left: number;
    top: number;
}

function offsetWithin(container: HTMLElement, item: HTMLElement): Offset {
    const offset = { left: item.offsetLeft, top: item.offsetTop };
    let parent = item.offsetParent;
    while (
        parent instanceof HTMLElement &&
        parent !== container &&
        container.contains(parent)
    ) {
        offset.left += parent.offsetLeft;
        offset.top += parent.offsetTop;
        parent = parent.offsetParent;
    }

    return offset;
}

export class ActiveMarker {
    private readonly marker = document.createElement('span');

    private active: HTMLElement;

    constructor(
        private readonly container: HTMLElement,
        active: HTMLElement,
        private readonly classes: ActiveMarkerClasses,
    ) {
        this.active = active;
        this.marker.className = classes.marker;
        this.marker.setAttribute('aria-hidden', 'true');
        this.place();
        container.append(this.marker);
        container.classList.add(classes.marked);

        const observer = new ResizeObserver(() => {
            this.place();
        });
        observer.observe(container, { box: 'border-box' });
        for (const item of container.children) {
            if (item !== this.marker) {
                observer.observe(item);
            }
        }
    }

    public moveTo(active: HTMLElement): void {
        this.active = active;
        this.marker.classList.add(this.classes.moving);
        this.place();
    }

    private place(): void {
        const { offsetWidth, offsetHeight } = this.active;
        const { left, top } = offsetWithin(this.container, this.active);
        Object.assign(this.marker.style, {
            height: `${String(offsetHeight)}px`,
            translate: `${String(left)}px ${String(top)}px`,
            width: `${String(offsetWidth)}px`,
        });
    }
}
