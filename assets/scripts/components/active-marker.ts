export interface ActiveMarkerClasses {
    marker: string;
    moving: string;
    marked: string;
}

export class ActiveMarker {
    private readonly marker = document.createElement('span');

    private active: HTMLElement;

    constructor(
        container: HTMLElement,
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
        const { offsetLeft, offsetTop, offsetWidth, offsetHeight } =
            this.active;
        Object.assign(this.marker.style, {
            height: `${String(offsetHeight)}px`,
            translate: `${String(offsetLeft)}px ${String(offsetTop)}px`,
            width: `${String(offsetWidth)}px`,
        });
    }
}
