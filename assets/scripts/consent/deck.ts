import { StepPile } from '~/scripts/card-pile';

const CARD = '[data-mino-consent-card]';
const CARDS = '[data-mino-consent-cards]';
const HEADING = '[data-mino-consent-heading]';
const KEPT_CLEAR =
    'main :is(h1, h2), main .mino-action, .mino-dishes__categories';
const LABELS = ['aria-labelledby', 'aria-describedby'] as const;

export class ConsentDeck {
    private readonly pile: StepPile;

    public constructor(private readonly root: HTMLElement) {
        this.pile = new StepPile(
            root.querySelector<HTMLElement>(CARDS) ?? root,
            [...root.querySelectorAll<HTMLElement>(CARD)],
            KEPT_CLEAR,
            () => this.introduce(),
        );
    }

    public get isAtStart(): boolean {
        return this.pile.position === 0;
    }

    public next(): void {
        this.pile.goTo(this.pile.position + 1);
    }

    public previous(): void {
        this.pile.goTo(this.pile.position - 1);
    }

    public restart(): void {
        this.pile.goTo(0);
    }

    public fit(): void {
        this.pile.measure();
    }

    public land(): void {
        this.pile.land();
    }

    public leave(): Promise<void> {
        return this.pile.leave();
    }

    public focus(): void {
        this.pile.current
            ?.querySelector<HTMLElement>(HEADING)
            ?.focus({ preventScroll: true });
    }

    private introduce(): void {
        for (const name of LABELS) {
            this.root.setAttribute(
                name,
                this.pile.current?.getAttribute(name) ?? '',
            );
        }
        this.focus();
    }
}
