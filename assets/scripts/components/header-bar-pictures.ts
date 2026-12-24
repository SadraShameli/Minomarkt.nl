import { Easing } from '~/scripts/motion/timing';
import { MOTION_QUERY } from '~/scripts/utils';

enum PictureSelector {
    Section = '[data-mino-header-bar-section]',
    Dish = '[data-mino-header-bar-dish]',
    Picture = '[data-mino-header-bar-picture]',
}

interface Direction {
    x: -1 | 0 | 1;
    y: -1 | 0 | 1;
}

const ACTIVE_CLASS = 'mino-header-panel__picture--active';
const DURATION = 520;
const TRAILING_DISTANCE = 30;

function directionBetween(from: Element, to: Element): Direction {
    const start = from.getBoundingClientRect();
    const end = to.getBoundingClientRect();
    const x = end.left - start.left;
    const y = end.top - start.top;

    return Math.abs(x) > Math.abs(y)
        ? { x: x > 0 ? 1 : -1, y: 0 }
        : { x: 0, y: y >= 0 ? 1 : -1 };
}

function offset({ x, y }: Direction, distance: number): string {
    return `${String(x * distance)}% ${String(y * distance)}%`;
}

class SectionPictures {
    private readonly pictures: readonly HTMLImageElement[];

    private current: HTMLImageElement | null;

    private link: Element | null;

    private layer = 1;

    public constructor(section: HTMLElement) {
        this.pictures = Array.from(
            section.querySelectorAll<HTMLImageElement>(PictureSelector.Picture),
        );
        this.current =
            this.pictures.find(({ classList }) =>
                classList.contains(ACTIVE_CLASS),
            ) ?? null;
        this.link =
            Array.from(
                section.querySelectorAll<HTMLElement>(PictureSelector.Dish),
            ).find(({ dataset }) => this.isShownFor(dataset)) ?? null;
    }

    public follow(link: HTMLElement): void {
        const direction = directionBetween(this.link ?? link, link);
        this.link = link;
        const next = this.pictures.find(
            ({ dataset }) =>
                dataset.minoHeaderBarPicture === link.dataset.minoHeaderBarDish,
        );
        if (!next || next === this.current) {
            return;
        }

        const previous = this.current;
        this.current = next;
        next.hidden = false;
        const show = (): void => {
            if (this.current === next) {
                this.slide(previous, next, direction);
            }
        };
        next.decode().then(show, show);
    }

    private isShownFor({ minoHeaderBarDish }: DOMStringMap): boolean {
        return (
            minoHeaderBarDish !== undefined &&
            minoHeaderBarDish === this.current?.dataset.minoHeaderBarPicture
        );
    }

    private slide(
        previous: HTMLImageElement | null,
        next: HTMLImageElement,
        direction: Direction,
    ): void {
        this.layer += 1;
        next.style.zIndex = String(this.layer);
        next.classList.add(ACTIVE_CLASS);
        if (!window.matchMedia(MOTION_QUERY).matches) {
            this.settle(next);

            return;
        }

        const timing = { duration: DURATION, easing: Easing.Soft };
        for (const animation of next.getAnimations()) {
            animation.cancel();
        }
        previous?.animate(
            { translate: offset(direction, TRAILING_DISTANCE) },
            { ...timing, fill: 'forwards' },
        );
        next.animate(
            [{ translate: offset(direction, -100) }, { translate: '0 0' }],
            timing,
        ).onfinish = () => this.settle(next);
    }

    private settle(shown: HTMLImageElement): void {
        if (this.current !== shown) {
            return;
        }

        for (const picture of this.pictures) {
            if (picture !== shown) {
                picture.classList.remove(ACTIVE_CLASS);
                for (const animation of picture.getAnimations()) {
                    animation.cancel();
                }
            }
        }
    }
}

export function followLinksWithPictures(panel: HTMLElement): void {
    const sections = new Map<HTMLElement, SectionPictures>();
    const follow = ({ target }: Event): void => {
        const link =
            target instanceof Element
                ? target.closest<HTMLElement>(PictureSelector.Dish)
                : null;
        const section = link?.closest<HTMLElement>(PictureSelector.Section);
        if (!link || !section) {
            return;
        }

        const pictures = sections.get(section) ?? new SectionPictures(section);
        sections.set(section, pictures);
        pictures.follow(link);
    };
    panel.addEventListener('pointerover', follow);
    panel.addEventListener('focusin', follow);
}
