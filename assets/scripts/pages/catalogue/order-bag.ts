import { play, whenEnded } from '~/scripts/motion';
import { onMouseArrival } from '~/scripts/motion/pointer';
import { MOTION_QUERY } from '~/scripts/utils';

enum BagSelector {
    Bag = '[data-mino-catalogue-bag]',
    Whole = '[data-mino-catalogue-bag-whole]',
    Dishes = '[data-mino-catalogue-bag-dishes]',
}

const SWAY = [0, -5, 4, -2, 0];
const FIRST_DISH = 260;
const NEXT_DISH = 110;

export class OrderBag {
    private readonly motion = window.matchMedia(MOTION_QUERY);

    private constructor(
        private readonly whole: HTMLElement,
        private readonly dishes: HTMLElement,
    ) {}

    public static mount(root: HTMLElement): OrderBag | null {
        const whole = root.querySelector<HTMLElement>(BagSelector.Whole);
        const dishes = whole?.querySelector<HTMLElement>(BagSelector.Dishes);
        if (!whole || !dishes) {
            return null;
        }

        const bag = new OrderBag(whole, dishes);
        onMouseArrival(root, BagSelector.Bag, () => bag.sway());

        return bag;
    }

    public update(next: ParentNode): void {
        const dishes = next.querySelector<HTMLElement>(BagSelector.Dishes);
        const names = dishes?.dataset.minoCatalogueBagDishes;
        if (
            !dishes ||
            names === undefined ||
            names === this.dishes.dataset.minoCatalogueBagDishes
        ) {
            return;
        }

        this.dishes.dataset.minoCatalogueBagDishes = names;
        const previous = [...this.dishes.children];
        const arriving = [
            ...dishes.querySelectorAll<HTMLElement>(':scope > *'),
        ];
        arriving.forEach((dish, order) => {
            dish.style.setProperty(
                '--fill-delay',
                `${String(FIRST_DISH + order * NEXT_DISH)}ms`,
            );
        });
        this.dishes.append(...arriving);
        if (!this.motion.matches) {
            previous.forEach((dish) => dish.remove());

            return;
        }

        for (const dish of previous) {
            whenEnded(
                play(
                    dish,
                    [{ transform: 'none' }, { transform: 'translateY(150%)' }],
                    {
                        duration: FIRST_DISH,
                        easing: 'cubic-bezier(0.5, 0, 0.9, 0.5)',
                        fill: 'forwards',
                    },
                ),
                () => dish.remove(),
            );
        }
        this.sway();
    }

    private sway(): void {
        if (this.motion.matches && this.whole.getAnimations().length === 0) {
            play(
                this.whole,
                SWAY.map((degrees) => ({ rotate: `${String(degrees)}deg` })),
                { duration: 620, easing: 'ease-in-out' },
            );
        }
    }
}
