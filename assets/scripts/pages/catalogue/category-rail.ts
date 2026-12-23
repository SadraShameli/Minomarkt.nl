enum RailSelector {
    Rail = '[data-mino-catalogue-rail]',
    Row = '[data-mino-catalogue-rail-row]',
    Active = '[aria-current]',
}

const STUCK_CLASS = 'mino-catalogue-rail--stuck';

export class CategoryRail {
    private top = 0;

    private constructor(private readonly rail: HTMLElement) {
        const follow = (): void => this.follow();
        window.addEventListener('scroll', follow, { passive: true });
        window.addEventListener('resize', () => this.measure());
        this.measure();
        this.showActive();
    }

    public static mount(root: HTMLElement): CategoryRail | null {
        const rail = root.querySelector<HTMLElement>(RailSelector.Rail);

        return rail ? new CategoryRail(rail) : null;
    }

    public get isShown(): boolean {
        return this.rail.offsetHeight > 0;
    }

    public get isStuck(): boolean {
        return this.rail.classList.contains(STUCK_CLASS);
    }

    public restingScroll(): number {
        const above = this.rail.previousElementSibling;
        const margin = parseFloat(getComputedStyle(this.rail).marginTop);

        return (
            window.scrollY +
            (above?.getBoundingClientRect().bottom ?? 0) +
            margin -
            this.top +
            this.rail.offsetHeight -
            (this.rail.firstElementChild?.clientHeight ?? 0)
        );
    }

    private measure(): void {
        this.top = parseFloat(getComputedStyle(this.rail).top) || 0;
        this.follow();
    }

    private follow(): void {
        this.rail.classList.toggle(
            STUCK_CLASS,
            this.isShown &&
                window.scrollY > 0 &&
                this.rail.getBoundingClientRect().top <= this.top + 1,
        );
    }

    private showActive(): void {
        const row = this.rail.querySelector<HTMLElement>(RailSelector.Row);
        const active = row?.querySelector<HTMLElement>(RailSelector.Active);
        if (row && active) {
            row.scrollLeft =
                active.offsetLeft - (row.clientWidth - active.offsetWidth) / 2;
        }
    }
}
