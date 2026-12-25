import * as z from 'zod/mini';

const choicesSchema = z.record(z.string(), z.array(z.string()));
const choicesPerDishSchema = z.record(z.string(), choicesSchema);

export type Choices = z.infer<typeof choicesSchema>;

const ROW_SELECTOR = '[data-mino-cart-row]';
const QUANTITY_SELECTOR = '[data-mino-qty-input]';

export class LineChange {
    private constructor(
        public readonly key: string,
        public readonly quantity: number,
        private readonly choicesPerDish: Readonly<Record<string, Choices>>,
    ) {}

    public static of(trigger: HTMLElement): LineChange | null {
        const { minoCartChange } = trigger.dataset;
        const row = trigger.closest<HTMLElement>(ROW_SELECTOR);
        const key = row?.dataset.minoCartRow;
        if (minoCartChange === undefined || !row || !key) {
            return null;
        }

        return new LineChange(
            key,
            Number(
                row.querySelector<HTMLInputElement>(QUANTITY_SELECTOR)?.value ??
                    1,
            ),
            choicesPerDishSchema.parse(JSON.parse(minoCartChange)),
        );
    }

    public choicesOf(dish: string): Choices {
        return this.choicesPerDish[dish] ?? {};
    }
}
