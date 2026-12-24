import { followFinger, isSwiped, onSwipe } from '~/scripts/card-pile/swipe';
import { Easing, play } from '~/scripts/motion/timing';
import { MOTION_QUERY } from '~/scripts/utils';

enum ReviewSelector {
    Slider = '[data-mino-review-slider]',
    List = '[data-mino-review-list]',
    Item = '[data-mino-review]',
    Quote = 'blockquote',
    Author = 'p',
    Photo = 'img',
    Previous = '[data-mino-step="previous"]',
    Next = '[data-mino-step="next"]',
}

const ACTIVE_CLASS = 'is-active';
const NEAR_CLASS = 'is-near';
const DRAGGED_CLASS = 'mino-review-slider--dragged';
const DRAG_PROPERTY = '--review-drag';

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
    const previous = slider.querySelector<HTMLButtonElement>(
        ReviewSelector.Previous,
    );
    const next = slider.querySelector<HTMLButtonElement>(ReviewSelector.Next);
    const list = slider.querySelector<HTMLElement>(ReviewSelector.List);
    if (!previous || !next || !list) {
        return;
    }

    let current = 0;
    const show = (index: number): void => {
        if (index === current || items[index] === undefined) {
            return;
        }

        current = index;
        items.forEach((item, position) => {
            item.classList.toggle(ACTIVE_CLASS, position === index);
            if (position <= index + 1) {
                item.classList.add(NEAR_CLASS);
            }
        });
        previous.disabled = index === 0;
        next.disabled = index === items.length - 1;
        enter(items[index]);
    };

    previous.addEventListener('click', () => show(current - 1));
    next.addEventListener('click', () => show(current + 1));
    onSwipe(list, {
        drag: (_, distance) => {
            slider.classList.add(DRAGGED_CLASS);
            slider.style.setProperty(
                DRAG_PROPERTY,
                `${String(followFinger(distance))}px`,
            );
        },
        finds: () => (previous.offsetWidth > 0 ? list : null),
        release: (_, distance, speed) => {
            slider.classList.remove(DRAGGED_CLASS);
            slider.style.removeProperty(DRAG_PROPERTY);
            if (isSwiped(distance, speed, list.offsetWidth)) {
                show(current - Math.sign(distance));
            }
        },
    });
}

export function initReviewSliders(root: HTMLElement): void {
    root.querySelectorAll<HTMLElement>(ReviewSelector.Slider).forEach(
        initReviewSlider,
    );
}
