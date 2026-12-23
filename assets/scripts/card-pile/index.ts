const VISIBLE_BEHIND = 2;

enum CardClass {
    Current = 'mino-card-pile__card--current',
    Gone = 'mino-card-pile__card--gone',
}

export class CardPile {
    private top = 0;

    public constructor(private readonly cards: readonly HTMLElement[]) {
        this.arrange();
    }

    public get position(): number {
        return this.top;
    }

    public get current(): HTMLElement | undefined {
        return this.cards[this.top];
    }

    public goTo(position: number): void {
        this.top = Math.min(Math.max(position, 0), this.cards.length - 1);
        this.arrange();
    }

    private arrange(): void {
        this.cards.forEach((card, index) => {
            const depth = index - this.top;
            card.style.setProperty(
                '--depth',
                String(Math.min(Math.max(depth, 0), VISIBLE_BEHIND)),
            );
            card.classList.toggle(CardClass.Current, depth === 0);
            card.classList.toggle(CardClass.Gone, depth < 0);
            card.inert = depth !== 0;
        });
    }
}
