import type { ActiveMarkerClasses } from '~/scripts/components/active-marker';

import { isSwiped, onSwipe } from '~/scripts/card-pile/swipe';
import { MOTION_QUERY } from '~/scripts/utils';

import { clamp } from './clamp';
import { DishCarousel, type DishElements } from './dish-carousel';
import { Follower } from './follower';

interface Grab {
    dish: number;
    position: number;
}

const DISH_SELECTOR = '[data-mino-dish]';
const PACE = { resting: 0.0005, speed: 9 } as const;
const EDGE_GIVE = 0.2;
const TRACKPAD_REACH = 40;
const TRACKPAD_QUIET = 160;

export abstract class DishTurner extends DishCarousel {
    protected readonly follower = new Follower(PACE, () => this.draw());

    protected readonly motion = window.matchMedia(MOTION_QUERY);

    private grab: Grab | null = null;

    private pushed = 0;

    private quiet = 0;

    protected constructor(
        elements: DishElements,
        markerClasses?: ActiveMarkerClasses,
    ) {
        super(elements, markerClasses);
        this.track.addEventListener('focusin', ({ target }) => {
            const slide =
                target instanceof Element && target.matches(':focus-visible')
                    ? target.closest<HTMLElement>(DISH_SELECTOR)
                    : null;
            const index = slide ? this.slides.indexOf(slide) : -1;
            if (index !== -1 && index !== this.aim) {
                this.show(index);
            }
        });
    }

    protected override get aim(): number {
        return this.follower.target;
    }

    protected abstract readonly canTurn: boolean;

    protected abstract readonly dishWidth: number;

    protected abstract draw(): void;

    protected show(index: number): void {
        const chosen = clamp(index, 0, this.lastIndex());
        if (this.motion.matches) {
            this.follower.follow(chosen);
        } else {
            this.follower.jump(chosen);
        }
    }

    protected restart(): void {
        this.follower.jump(0);
    }

    protected lastIndex(): number {
        return Math.max(0, this.slides.length - 1);
    }

    protected turnByHand(area: HTMLElement, resting?: HTMLElement): void {
        const isFree = (target: EventTarget | null): boolean =>
            this.canTurn &&
            !(target instanceof Node && resting?.contains(target) === true);

        onSwipe(area, {
            drag: (_, distance) => this.drag(distance),
            finds: (target) => (isFree(target) ? area : null),
            release: (_, distance, speed) => this.release(distance, speed),
            takesMouse: true,
        });
        area.addEventListener(
            'wheel',
            (event) => {
                const { deltaX, deltaY, target } = event;
                if (Math.abs(deltaX) > Math.abs(deltaY) && isFree(target)) {
                    event.preventDefault();
                    this.push(deltaX);
                }
            },
            { passive: false },
        );
    }

    private drag(distance: number): void {
        this.grab ??= { dish: this.aim, position: this.follower.position };
        const { dish, position } = this.grab;
        const wanted = clamp(
            position - distance / this.dishWidth,
            dish - 1,
            dish + 1,
        );
        const allowed = clamp(wanted, 0, this.lastIndex());
        this.follower.jump(allowed + (wanted - allowed) * EDGE_GIVE);
    }

    private release(distance: number, speed: number): void {
        const { dish } = this.grab ?? { dish: this.aim };
        this.grab = null;
        this.show(
            isSwiped(distance, speed, this.dishWidth)
                ? dish - Math.sign(distance)
                : dish,
        );
    }

    private push(delta: number): void {
        const before = Math.abs(this.pushed);
        this.pushed += delta;
        if (
            before < TRACKPAD_REACH &&
            Math.abs(this.pushed) >= TRACKPAD_REACH
        ) {
            this.show(this.aim + Math.sign(this.pushed));
        }
        window.clearTimeout(this.quiet);
        this.quiet = window.setTimeout(() => {
            this.pushed = 0;
        }, TRACKPAD_QUIET);
    }
}
