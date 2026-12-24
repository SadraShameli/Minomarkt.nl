import {
    ActiveMarker,
    type ActiveMarkerClasses,
} from '~/scripts/components/active-marker';
import { keepFocusInView } from '~/scripts/moving-row';
import { MOTION_QUERY } from '~/scripts/utils';

enum DishSelector {
    Panel = '[data-mino-dishes]',
    Categories = '[data-mino-dish-categories]',
    Category = '[data-mino-dish-category]',
    Track = '[data-mino-dish-track]',
    Slide = '[data-mino-dish]',
    Group = 'template[data-mino-dish-group]',
    Number = '[data-mino-dish-number]',
    Total = '[data-mino-dish-total]',
    Previous = '[data-mino-dish-previous], [data-mino-step="previous"]',
    Next = '[data-mino-dish-next], [data-mino-step="next"]',
    Image = 'img',
}

const ACTIVE_CLASS = 'is-active';
const MARKER_CLASSES = {
    marker: 'mino-dishes__marker',
    moving: 'mino-dishes__marker--moving',
    marked: 'mino-dishes__categories--marked',
} as const;
const EAGER_REACH = 1;

interface DishElements {
    panel: HTMLElement;
    categories: HTMLElement;
    track: HTMLElement;
    number: HTMLElement;
    total: HTMLElement;
    previous: HTMLButtonElement;
    next: HTMLButtonElement;
}

export abstract class DishCarousel {
    protected slides: readonly HTMLElement[];

    protected current = 0;

    protected readonly panel: HTMLElement;

    protected readonly track: HTMLElement;

    private readonly marker: ActiveMarker | null;

    private readonly groups = new Map<string, readonly HTMLElement[]>();

    protected constructor(
        private readonly elements: DishElements,
        markerClasses: ActiveMarkerClasses = MARKER_CLASSES,
    ) {
        this.panel = elements.panel;
        this.track = elements.track;
        this.slides = this.trackSlides();
        const first = this.buttons()[0];
        if (first) {
            this.groups.set(this.category(first), this.slides);
        }
        this.marker = first
            ? new ActiveMarker(elements.categories, first, markerClasses)
            : null;

        elements.previous.addEventListener('click', () => {
            this.show(this.aim - 1);
        });
        elements.next.addEventListener('click', () => {
            this.show(this.aim + 1);
        });
        keepFocusInView(elements.categories);
        elements.categories.addEventListener('click', (event) => {
            const button =
                event.target instanceof Element
                    ? event.target.closest<HTMLButtonElement>(
                          DishSelector.Category,
                      )
                    : null;
            if (button) {
                this.choose(button);
            }
        });
        elements.categories.addEventListener('pointerover', (event) => {
            const button =
                event.target instanceof Element
                    ? event.target.closest<HTMLButtonElement>(
                          DishSelector.Category,
                      )
                    : null;
            const first = button ? this.group(this.category(button))[0] : null;
            if (first) {
                this.loadImage(first);
            }
        });
    }

    protected get aim(): number {
        return this.current;
    }

    protected abstract show(index: number): void;

    protected abstract restart(): void;

    protected abstract replace(
        slides: readonly HTMLElement[],
        direction: 1 | -1,
    ): void;

    protected fill(slides: readonly HTMLElement[]): void {
        this.slides = slides;
        this.track.replaceChildren(...slides);
        this.mark(0);
        this.restart();
    }

    protected mark(index: number): void {
        this.current = index;
        this.slides.forEach((slide, position) => {
            slide.classList.toggle(ACTIVE_CLASS, position === index);
            if (Math.abs(position - index) <= EAGER_REACH) {
                this.loadImage(slide);
            }
        });
        this.elements.previous.disabled = index === 0;
        this.elements.next.disabled = index === this.slides.length - 1;

        this.write(this.elements.number, index + 1);
        this.write(this.elements.total, this.slides.length);
    }

    private write(element: HTMLElement, value: number): void {
        const text = String(value);
        if (element.textContent !== text) {
            element.textContent = text;
        }
    }

    protected loadImage(slide: HTMLElement): void {
        const image = slide.querySelector<HTMLImageElement>(DishSelector.Image);
        if (image?.loading === 'lazy') {
            image.loading = 'eager';
        }
    }

    private choose(button: HTMLButtonElement): void {
        const slides = this.group(this.category(button));
        const buttons = this.buttons();
        const previous = buttons.find(
            (other) => other.getAttribute('aria-pressed') === 'true',
        );
        if (slides.length === 0 || !previous) {
            return;
        }

        if (previous === button) {
            this.show(0);
        } else {
            const forward = buttons.indexOf(button) > buttons.indexOf(previous);
            previous.setAttribute('aria-pressed', 'false');
            button.setAttribute('aria-pressed', 'true');
            this.marker?.moveTo(button);
            this.replace(slides, forward ? 1 : -1);
        }

        const { categories } = this.elements;
        categories.scrollTo({
            behavior: window.matchMedia(MOTION_QUERY).matches
                ? 'smooth'
                : 'instant',
            left:
                button.offsetLeft -
                (categories.clientWidth - button.offsetWidth) / 2,
        });
    }

    private group(category: string): readonly HTMLElement[] {
        const existing = this.groups.get(category);
        if (existing) {
            return existing;
        }

        const template = Array.from(
            this.panel.querySelectorAll<HTMLTemplateElement>(
                DishSelector.Group,
            ),
        ).find((element) => element.dataset.minoDishGroup === category);
        const fragment = template
            ? document.importNode(template.content, true)
            : null;
        const slides = fragment
            ? Array.from(
                  fragment.querySelectorAll<HTMLElement>(DishSelector.Slide),
              )
            : [];
        this.groups.set(category, slides);

        return slides;
    }

    private category(button: HTMLElement): string {
        return button.dataset.minoDishCategory ?? '';
    }

    private buttons(): HTMLButtonElement[] {
        return Array.from(
            this.elements.categories.querySelectorAll<HTMLButtonElement>(
                DishSelector.Category,
            ),
        );
    }

    private trackSlides(): HTMLElement[] {
        return Array.from(
            this.track.querySelectorAll<HTMLElement>(DishSelector.Slide),
        );
    }
}

export function findDishElements(root: HTMLElement): DishElements | null {
    const panel = root.querySelector<HTMLElement>(DishSelector.Panel);
    const categories = root.querySelector<HTMLElement>(DishSelector.Categories);
    const track = root.querySelector<HTMLElement>(DishSelector.Track);
    const number = root.querySelector<HTMLElement>(DishSelector.Number);
    const total = root.querySelector<HTMLElement>(DishSelector.Total);
    const previous = root.querySelector<HTMLButtonElement>(
        DishSelector.Previous,
    );
    const next = root.querySelector<HTMLButtonElement>(DishSelector.Next);

    return panel && categories && track && number && total && previous && next
        ? { panel, categories, track, number, total, previous, next }
        : null;
}

export type { DishElements };
