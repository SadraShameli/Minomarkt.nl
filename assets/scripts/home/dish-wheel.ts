import type { DishElements } from './dish-carousel';

import { clamp } from './clamp';
import { DishTurner } from './dish-turner';
import { PriceRoll } from './price-roll';
import { WheelDish } from './wheel-dish';
import { WheelDots } from './wheel-dots';
import { presence, slowDown, speedUp } from './wheel-motion';

enum WheelSelector {
    Root = '[data-mino-wheel]',
    Stage = '[data-mino-wheel-stage]',
    Copy = '[data-mino-wheel-copy]',
    Dots = '[data-mino-wheel-dots]',
    Name = '[data-mino-wheel-name]',
    Price = '[data-mino-price-roll]',
    Image = 'img',
}

interface WheelElements {
    copy: HTMLElement;
    dots: HTMLElement;
    name: HTMLElement;
    price: HTMLElement;
    stage: HTMLElement;
}

interface Turn {
    slides: readonly HTMLElement[];
    direction: 1 | -1;
}

const MARKER_CLASSES = {
    marker: 'mino-wheel__marker',
    moving: 'mino-wheel__marker--moving',
    marked: 'mino-wheel__categories--marked',
} as const;
const TURNED_CLASS = 'mino-wheel--turned';
const PRELOAD_REACH = 2;
const TURN_REACH = 2.6;
const TURN_ROOM = { after: 0.6, before: 1.6 } as const;
const ARRIVE_FROM = -2.3;
const LEAVE_TIME = 300;
const ARRIVE_TIME = 900;
const PHOTO_PATIENCE = 350;
const SWIPE_SHARE = 0.6;
const WIDEST_SWIPE = 420;

export class DishWheel extends DishTurner {
    private readonly dots: WheelDots;

    private readonly price: PriceRoll;

    private readonly dishOf = new WeakMap<HTMLElement, WheelDish>();

    private dishes: readonly WheelDish[] = [];

    private turned = 0;

    private wanted: Turn | null = null;

    private isTurning = false;

    public constructor(
        elements: DishElements,
        private readonly parts: WheelElements,
    ) {
        super(elements, MARKER_CLASSES);
        this.dots = new WheelDots(parts.dots, (index) => this.show(index));
        this.price = new PriceRoll(parts.price, parts.copy);
        this.dishes = this.slides.map((slide) => this.dish(slide));
        this.mark(0);
        this.follower.jump(0);
        this.turnByHand(parts.stage, elements.categories);
    }

    protected get canTurn(): boolean {
        return !this.isTurning;
    }

    protected get dishWidth(): number {
        return Math.min(
            WIDEST_SWIPE,
            this.parts.stage.offsetWidth * SWIPE_SHARE,
        );
    }

    protected override mark(index: number): void {
        super.mark(index);
        this.dots.mark(index);
        const name = this.dishes[index]?.name ?? '';
        if (this.parts.name.textContent !== name) {
            this.parts.name.textContent = name;
        }
        const ahead = this.slides[index + PRELOAD_REACH];
        if (ahead) {
            this.loadImage(ahead);
        }
    }

    protected replace(slides: readonly HTMLElement[], direction: 1 | -1): void {
        this.wanted = { direction, slides };
        if (!this.isTurning) {
            void this.turn();
        }
    }

    private async turn(): Promise<void> {
        this.isTurning = true;
        this.panel.classList.add(TURNED_CLASS);
        while (this.wanted) {
            const { direction } = this.wanted;
            await this.spin(this.exit(direction), LEAVE_TIME, speedUp);
            const { slides } = this.wanted;
            this.wanted = null;
            this.turned = this.motion.matches ? ARRIVE_FROM : 0;
            this.dishes = slides.map((slide) => this.dish(slide));
            this.dots.name(this.dishes.map(({ name }) => name));
            this.fill(slides);
            await this.photoReady(slides[0]);
            await this.spin(0, ARRIVE_TIME, slowDown);
        }
        this.isTurning = false;
    }

    private exit(direction: 1 | -1): number {
        const { position } = this.follower;
        const rest =
            direction > 0
                ? this.slides.length + TURN_ROOM.after - position
                : -TURN_ROOM.before - position;

        return clamp(rest, -TURN_REACH, TURN_REACH);
    }

    private spin(
        to: number,
        time: number,
        ease: (share: number) => number,
    ): Promise<void> {
        if (!this.motion.matches) {
            this.turned = 0;
            this.draw();

            return Promise.resolve();
        }

        const from = this.turned;

        return new Promise((resolve) => {
            const begin = performance.now();
            const advance = (now: number): void => {
                const share = clamp((now - begin) / time);
                this.turned = from + (to - from) * ease(share);
                this.draw();
                if (share === 1 || (to === 0 && this.wanted)) {
                    resolve();
                } else {
                    window.requestAnimationFrame(advance);
                }
            };
            window.requestAnimationFrame(advance);
        });
    }

    private async photoReady(slide: HTMLElement | undefined): Promise<void> {
        const image = slide?.querySelector<HTMLImageElement>(
            WheelSelector.Image,
        );
        if (image && this.motion.matches) {
            await Promise.race([
                image.decode().catch(() => undefined),
                new Promise((resolve) =>
                    window.setTimeout(resolve, PHOTO_PATIENCE),
                ),
            ]);
        }
    }

    protected draw(): void {
        const position = this.follower.position + this.turned;
        const from = Math.floor(position);
        const share = position - from;
        this.dishes.forEach((dish, index) => dish.turn(index - position));

        const front = clamp(Math.round(position), 0, this.lastIndex());
        const leaving = this.dishes[clamp(from, 0, this.lastIndex())];
        const arriving = this.dishes[clamp(from + 1, 0, this.lastIndex())];
        const isConstant =
            leaving?.canOrder === true && arriving?.canOrder === true;
        this.dishes.forEach((dish, index) => {
            const isPassing = dish === leaving || dish === arriving;
            const isShown = isConstant && index === front;
            dish.showOrder(
                isPassing && !isConstant
                    ? presence(clamp(index - position, -1, 1))
                    : Number(isShown),
            );
        });
        this.price.roll(
            leaving?.digits ?? null,
            arriving?.digits ?? null,
            share,
        );
        this.dots.glide(clamp(position, 0, this.lastIndex()));

        if (front !== this.current) {
            this.mark(front);
        }
    }

    private dish(slide: HTMLElement): WheelDish {
        const dish = this.dishOf.get(slide) ?? new WheelDish(slide);
        this.dishOf.set(slide, dish);

        return dish;
    }
}

export function findWheelElements(root: HTMLElement): WheelElements | null {
    const wheel = root.querySelector<HTMLElement>(WheelSelector.Root);
    const stage = wheel?.querySelector<HTMLElement>(WheelSelector.Stage);
    const copy = wheel?.querySelector<HTMLElement>(WheelSelector.Copy);
    const dots = wheel?.querySelector<HTMLElement>(WheelSelector.Dots);
    const name = wheel?.querySelector<HTMLElement>(WheelSelector.Name);
    const price = wheel?.querySelector<HTMLElement>(WheelSelector.Price);

    return copy && dots && name && price && stage
        ? { copy, dots, name, price, stage }
        : null;
}
