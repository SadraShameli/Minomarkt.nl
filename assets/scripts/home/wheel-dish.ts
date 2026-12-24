import { clamp } from './clamp';
import { presence, smooth } from './wheel-motion';

enum DishPart {
    Line = '[data-mino-wheel-line]',
    About = '[data-mino-wheel-about]',
    Fade = '[data-mino-wheel-fade]',
    Order = '[data-mino-quick-view]',
    Window = '[data-mino-wheel-window]',
    Link = 'a',
}

const LINE_TRAVEL = 122;
const LINE_TILT = -3;
const LINE_TIME = 0.5;
const LEAVE_STAGGER = 0.05;
const ENTER_START = 0.4;
const ENTER_STAGGER = 0.06;
const ABOUT_TRAVEL = 70;

function lineShift(offset: number, line: number): number {
    return offset <= 0
        ? -smooth((-offset - line * LEAVE_STAGGER) / LINE_TIME)
        : 1 -
              smooth(
                  (1 - offset - ENTER_START - line * ENTER_STAGGER) / LINE_TIME,
              );
}

export class WheelDish {
    public readonly name: string;

    public readonly digits: readonly number[] | null;

    private readonly lines: readonly HTMLElement[];

    private readonly about: HTMLElement | null;

    private readonly fading: readonly HTMLElement[];

    private readonly order: HTMLElement | null;

    private readonly window: HTMLElement | null;

    private offset: number | null = null;

    public constructor(element: HTMLElement) {
        this.lines = Array.from(
            element.querySelectorAll<HTMLElement>(DishPart.Line),
        );
        this.about = element.querySelector<HTMLElement>(DishPart.About);
        this.fading = Array.from(
            element.querySelectorAll<HTMLElement>(DishPart.Fade),
        );
        this.order = element.querySelector<HTMLElement>(DishPart.Order);
        this.window = element.querySelector<HTMLElement>(DishPart.Window);
        this.name =
            element.querySelector(DishPart.Link)?.textContent?.trim() ?? '';
        const digits: unknown = JSON.parse(
            element.dataset.minoWheelPrice ?? 'null',
        );
        this.digits = Array.isArray(digits) ? digits.map(Number) : null;
    }

    public get canOrder(): boolean {
        return this.order !== null;
    }

    public turn(offset: number): void {
        this.window?.style.setProperty('--dish-turn', offset.toFixed(4));

        const near = clamp(offset, -1, 1);
        if (near === this.offset) {
            return;
        }

        this.offset = near;
        this.lines.forEach((line, index) => {
            const shift = lineShift(near, index);
            line.style.opacity = Math.abs(shift) === 1 ? '0' : '1';
            line.style.transform = `translate3d(0, ${(shift * LINE_TRAVEL).toFixed(2)}%, 0) rotate(${(shift * LINE_TILT).toFixed(2)}deg)`;
        });
        const opacity = presence(near).toFixed(3);
        if (this.about) {
            this.about.style.opacity = opacity;
            this.about.style.transform = `translate3d(0, ${(near * ABOUT_TRAVEL).toFixed(1)}px, 0)`;
        }
        this.fading.forEach((part) => {
            part.style.opacity = opacity;
        });
    }

    public showOrder(opacity: number): void {
        if (this.order) {
            this.order.style.opacity = opacity.toFixed(3);
        }
    }
}
