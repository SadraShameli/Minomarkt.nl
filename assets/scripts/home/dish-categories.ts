import { ActiveMarker } from '~/scripts/components/active-marker';
import { keepFocusInView } from '~/scripts/moving-row';
import { MOTION_QUERY } from '~/scripts/utils';

const CATEGORY_SELECTOR = '[data-mino-dish-category]';
const MARKER_CLASSES = {
    marker: 'mino-dishes__marker',
    moving: 'mino-dishes__marker--moving',
    marked: 'mino-dishes__categories--marked',
} as const;

export interface CategoryChoice {
    category: string;
    direction: number;
    isRow: boolean;
}

export class DishCategories {
    private readonly buttons: readonly HTMLButtonElement[];

    private readonly marker: ActiveMarker | null;

    private chosen: HTMLButtonElement | undefined;

    public constructor(
        private readonly element: HTMLElement,
        prepare: (category: string) => void,
        private readonly choose: (choice: CategoryChoice) => void,
    ) {
        this.buttons = Array.from(
            element.querySelectorAll<HTMLButtonElement>(CATEGORY_SELECTOR),
        );
        this.chosen = this.buttons[0];
        this.marker = this.chosen
            ? new ActiveMarker(element, this.chosen, MARKER_CLASSES)
            : null;
        keepFocusInView(element);
        element.addEventListener('pointerover', ({ target }) => {
            const button = this.buttonAt(target);
            if (button) {
                prepare(this.category(button));
            }
        });
        element.addEventListener('click', ({ target }) => {
            const button = this.buttonAt(target);
            if (button) {
                this.press(button);
            }
        });
    }

    public get current(): string {
        return this.chosen ? this.category(this.chosen) : '';
    }

    private press(button: HTMLButtonElement): void {
        const previous = this.chosen ?? button;
        previous.setAttribute('aria-pressed', 'false');
        button.setAttribute('aria-pressed', 'true');
        this.chosen = button;
        if (previous !== button) {
            this.marker?.moveTo(button);
        }
        this.choose({
            category: this.category(button),
            direction: Math.sign(
                this.buttons.indexOf(button) - this.buttons.indexOf(previous),
            ),
            isRow: previous.offsetTop === button.offsetTop,
        });
        this.element.scrollTo({
            behavior: window.matchMedia(MOTION_QUERY).matches
                ? 'smooth'
                : 'instant',
            left:
                button.offsetLeft -
                (this.element.clientWidth - button.offsetWidth) / 2,
        });
    }

    private buttonAt(target: EventTarget | null): HTMLButtonElement | null {
        return target instanceof Element
            ? target.closest<HTMLButtonElement>(CATEGORY_SELECTOR)
            : null;
    }

    private category(button: HTMLButtonElement): string {
        return button.dataset.minoDishCategory ?? '';
    }
}
