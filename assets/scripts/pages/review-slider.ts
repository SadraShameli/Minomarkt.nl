import { Easing, play } from '~/scripts/motion/timing';
import { MOTION_QUERY } from '~/scripts/utils';

enum ReviewSelector {
    Slider = '[data-mino-review-slider]',
    Item = '[data-mino-review]',
    Quote = 'blockquote',
    Author = 'p',
    Photo = 'img',
    Previous = '[data-mino-step="previous"]',
    Next = '[data-mino-step="next"]',
}

const ACTIVE_CLASS = 'is-active';

function enter(item: HTMLElement | undefined): void {
    if (!item || !window.matchMedia(MOTION_QUERY).matches) {
        return;
    }

    const quote = item.querySelector(ReviewSelector.Quote);
    const author = item.querySelector(ReviewSelector.Author);
    const photo = item.querySelector(ReviewSelector.Photo);
    if (quote) {
        play(quote, [{ opacity: 0, transform: 'translateY(32px)' }], {
            duration: 750,
        });
    }
    if (author) {
        play(author, [{ opacity: 0 }], { delay: 400 });
    }
    if (photo) {
        const round = `round ${getComputedStyle(photo).borderRadius}`;
        play(
            photo,
            [
                { clipPath: `inset(0 0 0 100% ${round})` },
                { clipPath: `inset(0 0 0 0 ${round})` },
            ],
            { duration: 1000, easing: Easing.Shutter },
        );
    }
}

function initReviewSlider(slider: HTMLElement): void {
    const items = Array.from(
        slider.querySelectorAll<HTMLElement>(ReviewSelector.Item),
    );
    let current = 0;
    const move = (step: number): void => {
        current = (current + step + items.length) % items.length;
        items.forEach((item, index) => {
            item.classList.toggle(ACTIVE_CLASS, index === current);
        });
        enter(items[current]);
    };

    slider
        .querySelector(ReviewSelector.Previous)
        ?.addEventListener('click', () => move(-1));
    slider
        .querySelector(ReviewSelector.Next)
        ?.addEventListener('click', () => move(1));
}

export function initReviewSliders(root: HTMLElement): void {
    root.querySelectorAll<HTMLElement>(ReviewSelector.Slider).forEach(
        initReviewSlider,
    );
}
