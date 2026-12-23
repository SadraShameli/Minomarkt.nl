import { onLayoutMove } from '~/scripts/card-pile';

const TWINS =
    '[data-mino-legal] a.mino-legal__consent, [data-mino-consent-switches], .mino-footer';
const CONTENT = '.mino-contents, .mino-order-bar';
const ASIDE_CLASS = 'mino-consent-button--aside';
const SHOWN = { visibilityProperty: true };

function boxesOf(selector: string): DOMRect[] {
    return [...document.querySelectorAll(selector)]
        .filter((element) => element.checkVisibility(SHOWN))
        .map((element) => element.getBoundingClientRect());
}

export class ConsentOpener {
    private frame = 0;

    public constructor(private readonly button: HTMLElement) {
        onLayoutMove(() => {
            this.frame ||= window.requestAnimationFrame(() => {
                this.frame = 0;
                this.place();
            });
        });
        this.place();
    }

    public onPress(run: () => void): void {
        this.button.addEventListener('click', run);
    }

    public show(): void {
        this.button.hidden = false;
        this.place();
    }

    public hide(): void {
        this.button.hidden = true;
    }

    public focus(): boolean {
        if (!this.button.checkVisibility(SHOWN)) {
            return false;
        }
        this.button.focus({ preventScroll: true });

        return true;
    }

    private place(): void {
        const own = this.button.getBoundingClientRect();
        const isTwinInView = boxesOf(TWINS).some(
            ({ bottom, top }) => bottom > 0 && top < window.innerHeight,
        );
        const isOverContent = boxesOf(CONTENT).some(
            ({ bottom, left, right, top }) =>
                left < own.right &&
                right > own.left &&
                top < own.bottom &&
                bottom > own.top,
        );
        this.button.classList.toggle(
            ASIDE_CLASS,
            isTwinInView || isOverContent,
        );
    }
}
