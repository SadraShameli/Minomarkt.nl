const DOT_SELECTOR = '[data-mino-dish-dot]';

export class DishDots {
    private dots: readonly HTMLButtonElement[];

    public constructor(
        private readonly element: HTMLElement,
        prepare: (index: number) => void,
        choose: (index: number) => void,
    ) {
        this.dots = this.find();
        element.addEventListener('pointerover', ({ target }) =>
            this.pass(target, prepare),
        );
        element.addEventListener('click', ({ target }) =>
            this.pass(target, choose),
        );
    }

    public name(names: readonly string[]): void {
        const [template] = this.dots;
        if (template) {
            this.element.replaceChildren(
                ...names.map((name) => {
                    const dot = template.cloneNode();
                    if (dot instanceof HTMLElement) {
                        dot.setAttribute('aria-label', name);
                    }

                    return dot;
                }),
            );
            this.dots = this.find();
        }
    }

    public mark(index: number): void {
        this.dots.forEach((dot, position) => {
            if (position === index) {
                dot.setAttribute('aria-current', 'true');
            } else {
                dot.removeAttribute('aria-current');
            }
        });
        this.element.style.setProperty('--dot-position', String(index));
    }

    private pass(
        target: EventTarget | null,
        use: (index: number) => void,
    ): void {
        const dot =
            target instanceof Element
                ? target.closest<HTMLButtonElement>(DOT_SELECTOR)
                : null;
        if (dot) {
            use(this.dots.indexOf(dot));
        }
    }

    private find(): HTMLButtonElement[] {
        return Array.from(
            this.element.querySelectorAll<HTMLButtonElement>(DOT_SELECTOR),
        );
    }
}
