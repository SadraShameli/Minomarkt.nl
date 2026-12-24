import { Easing, play } from '~/scripts/motion/timing';
import { MOTION_QUERY } from '~/scripts/utils';

import { HeldSteps } from './held-steps';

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
const NEAR_CLASS = 'is-near';
const TEXT_PROPERTY = '--review-text';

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

function measureText(slider: HTMLElement): void {
    new ResizeObserver(() => {
        const height =
            slider.offsetHeight -
            parseFloat(getComputedStyle(slider).paddingTop);
        slider.style.setProperty(TEXT_PROPERTY, `${String(height)}px`);
    }).observe(slider);
}

function initReviewSlider(slider: HTMLElement): void {
    const items = Array.from(
        slider.querySelectorAll<HTMLElement>(ReviewSelector.Item),
    );
    const previous = slider.querySelector<HTMLButtonElement>(
        ReviewSelector.Previous,
    );
    const next = slider.querySelector<HTMLButtonElement>(ReviewSelector.Next);
    if (!previous || !next) {
        return;
    }

    measureText(slider);

    let current = 0;
    const show = (index: number): void => {
        if (index === current) {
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
    const steps = new HeldSteps(slider, {
        count: items.length,
        isStepping: () => previous.offsetWidth > 0,
        show,
    });

    previous.addEventListener('click', () => steps.choose(current - 1));
    next.addEventListener('click', () => steps.choose(current + 1));
}

export function initReviewSliders(root: HTMLElement): void {
    root.querySelectorAll<HTMLElement>(ReviewSelector.Slider).forEach(
        initReviewSlider,
    );
}
