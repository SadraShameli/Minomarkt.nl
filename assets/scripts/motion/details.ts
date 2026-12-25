import { DESKTOP_QUERY } from '~/scripts/utils';

import type { Stage } from './stage';

import { countUp } from './count-up';
import { SplitUnit, splitText } from './split-text';
import { Easing, play } from './timing';

interface PhotoPace {
    duration: number;
    easing: Easing;
    step: number;
}

const COMPUTER_PACE: PhotoPace = {
    duration: 950,
    easing: Easing.Shutter,
    step: 110,
};
const PHONE_PACE: PhotoPace = { duration: 600, easing: Easing.Soft, step: 50 };

enum DetailSelector {
    Bars = '[data-mino-bars]',
    Count = '[data-mino-count]',
    Digits = '[data-mino-digits]',
    Pop = '[data-mino-pop]',
}

const PHOTO_MARK = '[data-mino-photo-mark]';
const MARK_START = 0.7;

export const ENTER_SELECTOR = '[data-mino-enter]';

export function own<T extends HTMLElement>(
    element: HTMLElement,
    selector: string,
): T[] {
    const inside = [...element.querySelectorAll<T>(selector)].filter(
        (found) => found.closest(ENTER_SELECTOR) === element,
    );

    return element.matches(selector) ? [element as T, ...inside] : inside;
}

export function openPhotos(
    element: HTMLElement,
    delay: number,
    stage: Stage,
): void {
    const { duration, easing, step } = window.matchMedia(DESKTOP_QUERY).matches
        ? COMPUTER_PACE
        : PHONE_PACE;
    own<HTMLImageElement>(element, 'img')
        .filter((photo) => photo.offsetWidth > 0)
        .forEach((photo, order) => {
            const round = `round ${getComputedStyle(photo).borderRadius}`;
            stage.add(
                play(
                    photo,
                    [
                        { clipPath: `inset(100% 0 0 0 ${round})` },
                        { clipPath: `inset(0 0 0 0 ${round})` },
                    ],
                    {
                        delay: delay + order * step,
                        duration,
                        easing,
                    },
                ),
            );

            const mark = photo.closest('picture')?.nextElementSibling;
            if (mark?.matches(PHOTO_MARK)) {
                stage.add(
                    play(mark, [{ transform: 'scale(0)' }], {
                        delay: delay + order * step + duration * MARK_START,
                        duration: 350,
                        easing: Easing.Spring,
                    }),
                );
            }
        });
}

export function rollDigits(
    element: HTMLElement,
    delay: number,
    stage: Stage,
): void {
    for (const digits of own(element, DetailSelector.Digits)) {
        const split = splitText(digits, SplitUnit.Character);
        if (!split) {
            continue;
        }

        stage.onClear(split.restore);
        stage.add(
            ...split.pieces.map((piece, order) =>
                play(piece, [{ transform: 'translateY(125%)' }], {
                    delay: delay + order * 45,
                    duration: 700,
                }),
            ),
        );
    }
}

export function fillBars(
    element: HTMLElement,
    delay: number,
    stage: Stage,
): void {
    for (const bars of own(element, DetailSelector.Bars)) {
        stage.add(
            ...[...bars.children].map((bar, order) =>
                play(bar, [{ translate: '-101% 0' }, { translate: '0 0' }], {
                    delay: delay + order * 380,
                    duration: 650,
                    easing: Easing.Glide,
                    pseudoElement: '::after',
                }),
            ),
        );
    }
}

export function popIn(element: HTMLElement, delay: number, stage: Stage): void {
    stage.add(
        ...own(element, DetailSelector.Pop).map((mark) =>
            play(mark, [{ transform: 'scale(0)' }], {
                delay,
                duration: 500,
                easing: Easing.Spring,
            }),
        ),
    );
}

export function countNumbers(
    element: HTMLElement,
    delay: number,
    stage: Stage,
): void {
    for (const number of own(element, DetailSelector.Count)) {
        countUp(number, delay, stage);
    }
}
