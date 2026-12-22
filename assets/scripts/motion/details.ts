import type { Stage } from './stage';

import { countUp } from './count-up';
import { type Drawing, DrawingName, DRAWINGS } from './drawings';
import { SplitUnit, splitText } from './split-text';
import { Easing, play } from './timing';

enum DetailSelector {
    Bars = '[data-mino-bars]',
    Count = '[data-mino-count]',
    Digits = '[data-mino-digits]',
    Drawing = '[data-mino-drawing]',
    Pop = '[data-mino-pop]',
}

export const ENTER_SELECTOR = '[data-mino-enter]';

const DRAWING_NAMES = new Map<string, DrawingName>(
    Object.values(DrawingName).map((name) => [name, name]),
);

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
                        delay: delay + order * 110,
                        duration: 950,
                        easing: Easing.Shutter,
                    },
                ),
            );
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

export function playDrawings(
    element: HTMLElement,
    delay: number,
    stage: Stage,
): void {
    for (const wrapper of own(element, DetailSelector.Drawing)) {
        const name = DRAWING_NAMES.get(wrapper.dataset.minoDrawing ?? '');
        const svg = wrapper.querySelector('svg');
        if (name === undefined || !svg) {
            continue;
        }

        const drawing: Drawing = DRAWINGS[name];
        const { overflow } = svg.style;
        svg.style.overflow = 'visible';
        stage.onClear(() => {
            svg.style.overflow = overflow;
        });
        stage.add(
            ...[
                drawing(svg, delay, 'minoDrawingLoop' in wrapper.dataset),
            ].flat(),
        );
    }
}
