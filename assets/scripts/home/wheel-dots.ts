const DOT_SELECTOR = '[data-mino-wheel-dot]';

export class WheelDots {
    private dots: readonly HTMLButtonElement[];

    public constructor(
        private readonly element: HTMLElement,
        choose: (index: number) => void,
    ) {
        this.dots = this.find();
        element.addEventListener('click', ({ target }) => {
            const dot =
                target instanceof Element
                    ? target.closest<HTMLButtonElement>(DOT_SELECTOR)
                    : null;
            if (dot) {
                choose(this.dots.indexOf(dot));
            }
        });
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
    }

    public glide(position: number): void {
        this.element.style.setProperty('--dot-position', position.toFixed(4));
    }

    private find(): HTMLButtonElement[] {
        return Array.from(
            this.element.querySelectorAll<HTMLButtonElement>(DOT_SELECTOR),
        );
    }
}
