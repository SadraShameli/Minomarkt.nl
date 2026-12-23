import { CardPile } from '~/scripts/card-pile';

const CARD = '[data-mino-consent-card]';
const HEADING = '[data-mino-consent-heading]';
const LABELS = ['aria-labelledby', 'aria-describedby'] as const;

export class ConsentDeck {
    private readonly pile: CardPile;

    public constructor(private readonly root: HTMLElement) {
        this.pile = new CardPile([...root.querySelectorAll<HTMLElement>(CARD)]);
    }

    public get isAtStart(): boolean {
        return this.pile.position === 0;
    }

    public next(): void {
        this.goTo(this.pile.position + 1);
    }

    public previous(): void {
        this.goTo(this.pile.position - 1);
    }

    public restart(): void {
        this.goTo(0);
    }

    public focus(): void {
        this.pile.current
            ?.querySelector<HTMLElement>(HEADING)
            ?.focus({ preventScroll: true });
    }

    private goTo(position: number): void {
        this.pile.goTo(position);
        for (const name of LABELS) {
            this.root.setAttribute(
                name,
                this.pile.current?.getAttribute(name) ?? '',
            );
        }
        this.focus();
    }
}
