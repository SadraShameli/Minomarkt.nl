import { Easing, play } from '~/scripts/motion/timing';
import { DESKTOP_QUERY, MOTION_QUERY } from '~/scripts/utils';

enum ProgressSelector {
    Body = '[data-mino-article-body]',
    Plate = '[data-mino-article-plate]',
    Pizza = '[data-mino-article-pizza]',
    Bar = '[data-mino-article-bar]',
}

interface ProgressParts {
    bar: HTMLElement;
    body: HTMLElement;
    pizza: HTMLElement;
    plate: HTMLElement;
}

const SHOWN_CLASS = 'mino-article-progress__plate--shown';
const SLICES = 8;
const SLICE_ANGLE = 360 / SLICES;
const SLICE_PACE = SLICES + 0.5;
const READING_LINE = 0.6;
const LAST_SCREEN = 0.3;
const LEAVING_LINE = 0.35;
const TURN = '14deg';
const TURN_DURATION = 450;

export class ReadingProgress {
    private readonly desktop = window.matchMedia(DESKTOP_QUERY);

    private eaten = 0;

    private hasPizza = false;

    private constructor(private readonly parts: ProgressParts) {
        const update = (): void => this.update();
        window.addEventListener('scroll', update, { passive: true });
        window.addEventListener('resize', update);
        this.desktop.addEventListener('change', () => void this.drawPizza());
        void this.drawPizza();
        update();
    }

    public static mount(root: HTMLElement): void {
        const body = root.querySelector<HTMLElement>(ProgressSelector.Body);
        const plate = document.querySelector<HTMLElement>(
            ProgressSelector.Plate,
        );
        const pizza = document.querySelector<HTMLElement>(
            ProgressSelector.Pizza,
        );
        const bar = document.querySelector<HTMLElement>(ProgressSelector.Bar);
        if (body && plate && pizza && bar) {
            new ReadingProgress({ bar, body, pizza, plate });
        }
    }

    private async drawPizza(): Promise<void> {
        if (this.hasPizza || !this.desktop.matches) {
            return;
        }

        this.hasPizza = true;
        const { default: drawing } =
            await import('~/icons/account/pizza.svg?raw');
        this.parts.pizza.innerHTML = drawing;
    }

    private update(): void {
        const { bar, body, plate } = this.parts;
        const { bottom, height, top } = body.getBoundingClientRect();
        const screen = window.innerHeight;
        const read = Math.min(
            1,
            Math.max(
                0,
                (screen * READING_LINE - top) / (height - screen * LAST_SCREEN),
            ),
        );

        plate.classList.toggle(
            SHOWN_CLASS,
            top < screen * READING_LINE && bottom > screen * LEAVING_LINE,
        );
        bar.style.transform = `scaleX(${bottom < 0 ? 0 : read})`;
        this.eat(Math.min(SLICES, Math.floor(read * SLICE_PACE)));
    }

    private eat(slices: number): void {
        if (slices === this.eaten) {
            return;
        }

        const { pizza, plate } = this.parts;
        if (window.matchMedia(MOTION_QUERY).matches) {
            play(
                plate,
                [
                    { rotate: '0deg' },
                    { rotate: slices > this.eaten ? TURN : `-${TURN}` },
                    { rotate: '0deg' },
                ],
                { duration: TURN_DURATION, easing: Easing.Soft },
            );
        }
        this.eaten = slices;
        pizza.style.maskImage =
            slices > 0
                ? `conic-gradient(transparent ${slices * SLICE_ANGLE}deg, black 0)`
                : 'none';
    }
}
