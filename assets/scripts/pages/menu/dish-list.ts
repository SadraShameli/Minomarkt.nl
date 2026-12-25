enum DishSelector {
    Panel = '[data-mino-menu-panel]',
    Category = '[data-mino-menu-category]',
    Dish = '[data-mino-menu-dish]',
    Entrance = '[data-mino-enter]',
    Empty = '[data-mino-menu-empty]',
}

const FILTERED_CLASS = 'mino-menu-card--filtered';
const EMPTY_CLASS = 'mino-menu-card--empty';

interface DishChoice {
    ids: ReadonlySet<string> | null;
    labels: ReadonlySet<string>;
}

interface Dish {
    element: HTMLElement;
    id: string;
    labels: readonly string[];
}

function isChosen(dish: Dish, { ids, labels }: DishChoice): boolean {
    return (
        (ids === null || ids.has(dish.id)) &&
        [...labels].every((label) => dish.labels.includes(label))
    );
}

function hideWithoutDishes(
    boxes: readonly HTMLElement[],
    selector: string,
): void {
    for (const box of boxes) {
        box.hidden = box.querySelector(`${selector}:not([hidden])`) === null;
    }
}

export class DishList {
    public readonly categories: readonly HTMLElement[];

    public readonly panels: readonly HTMLElement[];

    private readonly dishes: readonly Dish[];

    public constructor(private readonly card: HTMLElement) {
        this.panels = [
            ...card.querySelectorAll<HTMLElement>(DishSelector.Panel),
        ];
        this.categories = [
            ...card.querySelectorAll<HTMLElement>(DishSelector.Category),
        ];
        this.dishes = [
            ...card.querySelectorAll<HTMLElement>(DishSelector.Dish),
        ].map((element) => ({
            element,
            id: element.dataset.minoMenuDish ?? '',
            labels: element.dataset.minoMenuLabels?.split(' ') ?? [],
        }));
    }

    public show(choice: DishChoice): number {
        const isFiltered = choice.ids !== null || choice.labels.size > 0;
        let count = 0;
        for (const dish of this.dishes) {
            const isVisible = isChosen(dish, choice);
            dish.element.hidden = !isVisible;
            count += Number(isVisible);
        }
        hideWithoutDishes(this.categories, DishSelector.Dish);
        hideWithoutDishes(this.panels, DishSelector.Category);
        this.card.classList.toggle(FILTERED_CLASS, isFiltered);
        this.card.classList.toggle(EMPTY_CLASS, count === 0);
        if (isFiltered) {
            this.skipEntrances();
        }

        return count;
    }

    private skipEntrances(): void {
        const shown = [
            ...this.categories.filter(({ hidden }) => !hidden),
            ...this.card.querySelectorAll<HTMLElement>(DishSelector.Empty),
        ];
        for (const box of shown) {
            for (const element of box.querySelectorAll<HTMLElement>(
                DishSelector.Entrance,
            )) {
                element.dataset.minoEntered = 'shown';
            }
        }
    }
}
