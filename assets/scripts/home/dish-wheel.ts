import {
    DESKTOP_QUERY,
    MOTION_QUERY,
    onScrollRest,
    RestingPlace,
} from '~/scripts/utils';

import type { DishElements } from './dish-carousel';
import type { LayerStack } from './layers';

import { clamp } from './clamp';
import { DishCarousel } from './dish-carousel';
import { Follower } from './follower';
import { PriceRoll } from './price-roll';
import { WheelDish } from './wheel-dish';
import { WheelDots } from './wheel-dots';
import { pausing, presence, slowDown, speedUp } from './wheel-motion';

enum WheelSelector {
    Root = '[data-mino-wheel]',
    Copy = '[data-mino-wheel-copy]',
    Dots = '[data-mino-wheel-dots]',
    Name = '[data-mino-wheel-name]',
    Price = '[data-mino-price-roll]',
    Runway = '[data-mino-dish-runway]',
    Slide = '[data-mino-dish]',
    Image = 'img',
}

interface WheelElements {
    copy: HTMLElement;
    dots: HTMLElement;
    name: HTMLElement;
    price: HTMLElement;
    runway: HTMLElement;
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
const PACE = { resting: 0.0006, speed: 11 } as const;
const PRELOAD_REACH = 2;
const TURN_REACH = 2.6;
const TURN_ROOM = { after: 0.6, before: 1.6 } as const;
const ARRIVE_FROM = -2.3;
const LEAVE_TIME = 300;
const ARRIVE_TIME = 900;
const PHOTO_PATIENCE = 350;
const ARRIVED = 0.001;

export class DishWheel extends DishCarousel {
    private readonly follower: Follower;

    private readonly resting = new RestingPlace();

    private readonly dots: WheelDots;

    private readonly price: PriceRoll;

    private readonly dishOf = new WeakMap<HTMLElement, WheelDish>();

    private dishes: readonly WheelDish[] = [];

    private readonly desktop = window.matchMedia(DESKTOP_QUERY);

    private measuredWidth = 0;

    private step = 0;

    private turned = 0;

    private wanted: Turn | null = null;

    private isTurning = false;

    public constructor(
        elements: DishElements,
        private readonly parts: WheelElements,
        private readonly layers: LayerStack | null,
    ) {
        super(elements, MARKER_CLASSES);
        this.follower = new Follower(PACE, () => this.draw());
        this.dots = new WheelDots(parts.dots, (index) => this.show(index));
        this.price = new PriceRoll(parts.price, parts.copy);
        this.dishes = this.slides.map((slide) => this.dish(slide));
        this.measure();
        this.mark(Math.round(this.reached()));
        this.land();
        this.listen();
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

    protected show(index: number): void {
        const chosen = clamp(index, 0, this.lastIndex());
        if (this.step === 0) {
            this.follower.jump(chosen);
        } else {
            window.scrollTo({
                behavior: window.matchMedia(MOTION_QUERY).matches
                    ? 'smooth'
                    : 'instant',
                top: this.start() + chosen * this.step,
            });
        }
    }

    protected restart(): void {
        this.measure();
        const start = this.start();
        if (this.step > 0 && window.scrollY > start) {
            window.scrollTo({ behavior: 'instant', top: start });
        }
        this.resting.leave();
        this.follower.jump(0);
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
            this.turned = this.layers ? ARRIVE_FROM : 0;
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
        if (!this.layers) {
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
        if (image && this.layers) {
            await Promise.race([
                image.decode().catch(() => undefined),
                new Promise((resolve) =>
                    window.setTimeout(resolve, PHOTO_PATIENCE),
                ),
            ]);
        }
    }

    private listen(): void {
        window.addEventListener(
            'scroll',
            () => {
                if (this.step > 0) {
                    this.follower.follow(this.resting.passing(this.reached()));
                }
            },
            { passive: true },
        );
        onScrollRest(this.track, () => {
            if (this.step > 0) {
                this.follower.follow(this.nextDish());
            }
        });
        window.addEventListener('resize', () => {
            const isToolbar =
                window.innerWidth === this.measuredWidth &&
                !this.desktop.matches;
            this.measure();
            if (isToolbar && this.step > 0) {
                this.follower.follow(this.nextDish());
            } else {
                this.land();
            }
        });
        this.track.addEventListener('focusin', ({ target }) => {
            const slide =
                target instanceof Element && target.matches(':focus-visible')
                    ? target.closest<HTMLElement>(WheelSelector.Slide)
                    : null;
            const index = slide ? this.slides.indexOf(slide) : -1;
            if (index !== -1 && index !== this.current) {
                this.show(index);
            }
        });
    }

    private draw(): void {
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

    private measure(): void {
        const { runway } = this.parts;
        const last = this.lastIndex();
        this.measuredWidth = window.innerWidth;
        runway.style.setProperty('--dish-count', String(this.slides.length));
        this.step = this.layers && last > 0 ? runway.offsetHeight / last : 0;
    }

    private start(): number {
        const layer = this.panel.parentElement;

        return layer && this.layers ? this.layers.resting(layer) : 0;
    }

    private reached(): number {
        return this.step === 0
            ? clamp(this.current, 0, this.lastIndex())
            : pausing(
                  clamp(
                      (window.scrollY - this.start()) / this.step,
                      0,
                      this.lastIndex(),
                  ),
              );
    }

    private nextDish(): number {
        return this.resting.settle(this.reached(), (index, direction) =>
            direction > 0
                ? Math.ceil(index - ARRIVED)
                : Math.floor(index + ARRIVED),
        );
    }

    private land(): void {
        this.follower.jump(this.resting.settle(this.reached(), Math.round));
    }

    private lastIndex(): number {
        return Math.max(0, this.slides.length - 1);
    }

    private dish(slide: HTMLElement): WheelDish {
        const dish = this.dishOf.get(slide) ?? new WheelDish(slide);
        this.dishOf.set(slide, dish);

        return dish;
    }
}

export function findWheelElements(root: HTMLElement): WheelElements | null {
    const wheel = root.querySelector<HTMLElement>(WheelSelector.Root);
    const copy = wheel?.querySelector<HTMLElement>(WheelSelector.Copy);
    const dots = wheel?.querySelector<HTMLElement>(WheelSelector.Dots);
    const name = wheel?.querySelector<HTMLElement>(WheelSelector.Name);
    const price = wheel?.querySelector<HTMLElement>(WheelSelector.Price);
    const runway = root.querySelector<HTMLElement>(WheelSelector.Runway);

    return copy && dots && name && price && runway
        ? { copy, dots, name, price, runway }
        : null;
}
