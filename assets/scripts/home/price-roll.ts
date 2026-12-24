import { presence, smooth } from './wheel-motion';

const DIGIT_SELECTOR = '[data-mino-price-digit]';
const DIGIT_DELAY = 0.07;
const LONGEST_DELAY = 3;
const TURN = 10;
const ROLL_TIME = 1 - LONGEST_DELAY * DIGIT_DELAY;

type Digits = readonly number[] | null;

function digitAhead(from: number, to: number): number {
    if (to < 0 && from >= 0) {
        return from + 1;
    }

    return to < from ? to + TURN : to;
}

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
        const rooms = this.columns.map((column, index) => {
            const delay = Math.min(LONGEST_DELAY, last - index) * DIGIT_DELAY;
            const origin = start[index] ?? 0;
            const goal = end[index] ?? 0;
            const turned = smooth((share - delay) / ROLL_TIME);
            const digit = origin + (digitAhead(origin, goal) - origin) * turned;
            const room =
                Number(origin >= 0) * (1 - turned) + Number(goal >= 0) * turned;
            column.style.setProperty('--price-digit', digit.toFixed(4));
            column.style.setProperty('--price-room', room.toFixed(4));

            return room;
        });
        const shown = rooms.reduce((total, room) => total + room, 0).toFixed(3);
        if (this.space.style.getPropertyValue('--price-digits') !== shown) {
            this.space.style.setProperty('--price-digits', shown);
        }
    }
}
