import { clamp } from './clamp';
import { presence, smooth } from './wheel-motion';

const DIGIT_SELECTOR = '[data-mino-price-digit]';
const DIGIT_DELAY = 0.07;
const LONGEST_DELAY = 3;
const ROLL_TIME = 1 - LONGEST_DELAY * DIGIT_DELAY;

type Digits = readonly number[] | null;

export class PriceRoll {
    private readonly columns: readonly HTMLElement[];

    public constructor(
        private readonly element: HTMLElement,
        private readonly space: HTMLElement,
    ) {
        this.columns = Array.from(
            element.querySelectorAll<HTMLElement>(DIGIT_SELECTOR),
        );
    }

    public roll(from: Digits, to: Digits, share: number): void {
        this.element.style.opacity = String(
            Math.max(
                from ? presence(to ? 0 : share) : 0,
                to ? presence(from ? 0 : 1 - share) : 0,
            ),
        );

        const start = from ?? to;
        const end = to ?? from;
        if (!start || !end) {
            return;
        }

        const last = this.columns.length - 1;
        const digits = this.columns.map((column, index) => {
            const delay = Math.min(LONGEST_DELAY, last - index) * DIGIT_DELAY;
            const origin = start[index] ?? 0;
            const digit =
                origin +
                ((end[index] ?? 0) - origin) *
                    smooth((share - delay) / ROLL_TIME);
            column.style.setProperty('--price-digit', digit.toFixed(4));

            return digit;
        });
        const shown = digits
            .reduce((total, digit) => total + clamp(digit + 1), 0)
            .toFixed(3);
        if (this.space.style.getPropertyValue('--price-digits') !== shown) {
            this.space.style.setProperty('--price-digits', shown);
        }
    }
}
