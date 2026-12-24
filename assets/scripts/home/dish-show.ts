import { MOTION_QUERY } from '~/scripts/utils';

import { clamp } from './clamp';
import { type CategoryChoice, DishCategories } from './dish-categories';
import { DishDots } from './dish-dots';
import { moveByHand } from './dish-hand';
import { DishScroll } from './dish-scroll';
import { DishView } from './dish-view';

enum DishSelector {
    Root = '[data-mino-dishes]',
    Stage = '[data-mino-dish-stage]',
    Categories = '[data-mino-dish-categories]',
    Track = '[data-mino-dish-track]',
    Slide = '[data-mino-dish]',
    Group = 'template[data-mino-dish-group]',
    Dots = '[data-mino-dish-dots]',
    Name = '[data-mino-dish-name]',
    Number = '[data-mino-dish-number]',
    Total = '[data-mino-dish-total]',
    Previous = '[data-mino-step="previous"]',
    Next = '[data-mino-step="next"]',
}

enum Axis {
    Across = 'across',
    Down = 'down',
}

interface DishElements {
    categories: HTMLElement;
    dots: HTMLElement;
    name: HTMLElement;
    next: HTMLButtonElement;
    number: HTMLElement;
    previous: HTMLButtonElement;
    root: HTMLElement;
    stage: HTMLElement;
    total: HTMLElement;
    track: HTMLElement;
}

const CHANGED_CLASS = 'mino-dishes--changed';
const SHIFT = 24;
const PHOTO_PATIENCE = 1000;
const LOAD_BEHIND = 1;
const LOAD_AHEAD = 2;

function shiftOf(axis: Axis, direction: number): string {
    const shift = `${String(SHIFT * direction)}px`;

    return axis === Axis.Across ? `${shift} 0px` : `0px ${shift}`;
}

export class DishShow {
    private readonly motion = window.matchMedia(MOTION_QUERY);

    private readonly groups = new Map<string, readonly DishView[]>();

    private readonly dots: DishDots;

    private readonly scroll: DishScroll | null;

    private dishes: readonly DishView[];

    private shown: readonly DishView[];

    private current = 0;

    private changes = 0;

    public constructor(
        private readonly elements: DishElements,
        isHeld: boolean,
    ) {
        const { categories, dots, next, previous, root, stage, track } =
            elements;
        this.dishes = this.viewsIn(track);
        this.shown = this.dishes.slice(0, 1);
        this.dots = new DishDots(
            dots,
            (index) => this.dishes[index]?.load(),
            (index) => this.show(index),
        );
        const chooser = new DishCategories(
            categories,
            (category) => this.group(category)[0]?.load(),
            (choice) => this.choose(choice),
        );
        this.groups.set(chooser.current, this.dishes);
        this.mark(0);
        this.scroll = isHeld
            ? DishScroll.along(root, this.dishes.length, (index) =>
                  this.turn(index),
              )
            : null;
        if (this.scroll) {
            this.turn(this.scroll.index);
        }

        previous.addEventListener('click', () => this.show(this.current - 1));
        next.addEventListener('click', () => this.show(this.current + 1));
        track.addEventListener('focusin', ({ target }) => {
            const index =
                target instanceof Element && target.matches(':focus-visible')
                    ? this.dishes.findIndex(({ slide }) =>
                          slide.contains(target),
                      )
                    : -1;
            if (index !== -1) {
                this.show(index);
            }
        });
        moveByHand(stage, categories, {
            drag: (distance) => {
                this.settle();
                this.shown.at(-1)?.hold(distance);
            },
            letGo: () => {
                if (this.shown.at(-1) === this.dishes[this.current]) {
                    this.shown.at(-1)?.letGo();
                }
            },
            step: (direction) =>
                this.show(this.current + direction, Axis.Across),
        });
    }

    private show(index: number, axis = Axis.Down): void {
        this.turn(index, axis);
        this.scroll?.choose(this.current);
    }

    private turn(index: number, axis = Axis.Down): void {
        const chosen = clamp(index, 0, this.dishes.length - 1);
        const direction = Math.sign(chosen - this.current);
        if (direction !== 0) {
            this.mark(chosen);
            void this.change(shiftOf(axis, direction));
        }
    }

    private choose({ category, direction, isRow }: CategoryChoice): void {
        const dishes = this.group(category);
        if (direction === 0) {
            this.show(0);
        } else if (dishes.length > 0) {
            this.dishes = dishes;
            this.dots.name(dishes.map(({ name }) => name));
            this.place();
            this.mark(0);
            this.scroll?.restart(dishes.length);
            void this.change(
                shiftOf(isRow ? Axis.Across : Axis.Down, direction),
            );
        }
    }

    private place(): void {
        const leaving = this.shown.filter(
            (dish) => !this.dishes.includes(dish),
        );
        leaving.forEach(({ slide }) => {
            slide.inert = true;
        });
        this.dishes.forEach(({ slide }) => {
            slide.inert = false;
        });
        this.elements.track.replaceChildren(
            ...[...leaving, ...this.dishes].map(({ slide }) => slide),
        );
    }

    private async change(shift: string): Promise<void> {
        const change = ++this.changes;
        this.elements.root.classList.add(CHANGED_CLASS);
        const dish = this.dishes[this.current];
        await dish?.ready(PHOTO_PATIENCE);
        if (!dish || change !== this.changes) {
            return;
        }

        const leaving = this.shown.filter((other) => other !== dish);
        this.shown = [...leaving, dish];
        if (this.motion.matches) {
            leaving
                .filter(({ isLeaving }) => !isLeaving)
                .forEach((other) => other.leave(() => this.drop(other)));
            dish.enter(shift);
        } else {
            this.settle();
        }
    }

    private settle(): void {
        const front = this.shown.at(-1);
        this.shown.forEach((dish) => {
            dish.swap(dish === front);
            if (dish !== front) {
                this.drop(dish);
            }
        });
    }

    private drop(dish: DishView): void {
        this.shown = this.shown.filter((other) => other !== dish);
        if (!this.dishes.includes(dish)) {
            dish.slide.remove();
        }
    }

    private mark(index: number): void {
        const { name, next, number, previous, total } = this.elements;
        this.current = index;
        this.dishes
            .slice(Math.max(0, index - LOAD_BEHIND), index + LOAD_AHEAD + 1)
            .forEach((dish) => dish.load());
        this.dots.mark(index);
        previous.disabled = index === 0;
        next.disabled = index === this.dishes.length - 1;
        this.write(name, this.dishes[index]?.name ?? '');
        this.write(number, String(index + 1));
        this.write(total, String(this.dishes.length));
    }

    private write(element: HTMLElement, text: string): void {
        if (element.textContent !== text) {
            element.textContent = text;
        }
    }

    private group(category: string): readonly DishView[] {
        const known = this.groups.get(category);
        if (known) {
            return known;
        }

        const template = Array.from(
            this.elements.root.querySelectorAll<HTMLTemplateElement>(
                DishSelector.Group,
            ),
        ).find(({ dataset }) => dataset.minoDishGroup === category);
        const dishes = template
            ? this.viewsIn(document.importNode(template.content, true))
            : [];
        this.groups.set(category, dishes);

        return dishes;
    }

    private viewsIn(parent: ParentNode): DishView[] {
        return Array.from(
            parent.querySelectorAll<HTMLElement>(DishSelector.Slide),
            (slide) => new DishView(slide),
        );
    }
}

export function findDishElements(page: HTMLElement): DishElements | null {
    const root = page.querySelector<HTMLElement>(DishSelector.Root);
    const find = (selector: DishSelector): HTMLElement | null =>
        root?.querySelector<HTMLElement>(selector) ?? null;
    const button = (selector: DishSelector): HTMLButtonElement | null =>
        root?.querySelector<HTMLButtonElement>(selector) ?? null;
    const categories = find(DishSelector.Categories);
    const dots = find(DishSelector.Dots);
    const name = find(DishSelector.Name);
    const next = button(DishSelector.Next);
    const number = find(DishSelector.Number);
    const previous = button(DishSelector.Previous);
    const stage = find(DishSelector.Stage);
    const total = find(DishSelector.Total);
    const track = find(DishSelector.Track);

    return root &&
        categories &&
        dots &&
        name &&
        next &&
        number &&
        previous &&
        stage &&
        total &&
        track
        ? {
              categories,
              dots,
              name,
              next,
              number,
              previous,
              root,
              stage,
              total,
              track,
          }
        : null;
}
