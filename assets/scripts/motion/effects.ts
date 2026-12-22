import type { Stage } from './stage';

import { countUp } from './count-up';
import {
    countNumbers,
    fillBars,
    openPhotos,
    popIn,
    rollDigits,
} from './details';
import { enterDrawings } from './play-drawings';
import { SplitUnit, splitText } from './split-text';
import { Easing, play } from './timing';

export enum EntranceEffect {
    Card = 'card',
    Form = 'form',
    Rise = 'rise',
    Row = 'row',
    Table = 'table',
    Title = 'title',
}

type Enter = (element: HTMLElement, delay: number, stage: Stage) => void;

interface Entrance {
    enter: Enter;
    step: number;
    drawingDelay: number;
}

const LINE_GAP = 8;
const LAST_TABLE_STEP = 12;
const FIELDS =
    'label, input:not([type="hidden"]), select, textarea, button, a, legend';

const rise = (element: HTMLElement, delay: number, stage: Stage): void => {
    stage.add(
        play(element, [{ opacity: 0, transform: 'translateY(30px)' }], {
            delay,
            duration: 750,
        }),
    );
    countNumbers(element, delay + 100, stage);
};

const title = (element: HTMLElement, delay: number, stage: Stage): void => {
    const split = splitText(element, SplitUnit.Word);
    if (!split) {
        rise(element, delay, stage);

        return;
    }

    stage.onClear(split.restore);
    let line = -1;
    let top = -Infinity;
    let order = 0;
    const tops = split.pieces.map(
        (piece) => piece.parentElement?.offsetTop ?? 0,
    );
    split.pieces.forEach((piece, index) => {
        const pieceTop = tops[index] ?? 0;
        if (Math.abs(pieceTop - top) > LINE_GAP) {
            line += 1;
            top = pieceTop;
            order = 0;
        }
        stage.add(
            play(piece, [{ transform: 'translateY(125%) rotate(4deg)' }], {
                delay: delay + line * 110 + order * 45,
                duration: 900,
            }),
        );
        order += 1;
    });
    const isCounted = 'minoCount' in element.dataset;
    const counted = isCounted
        ? [split.copy]
        : split.copy.querySelectorAll<HTMLElement>('[data-mino-count]');
    for (const number of counted) {
        countUp(number, delay + 100, stage);
    }
};

const card = (element: HTMLElement, delay: number, stage: Stage): void => {
    stage.add(
        play(
            element,
            [
                { opacity: 0, transform: 'translateY(70px)' },
                { offset: 0.4, opacity: 1 },
                { opacity: 1, transform: 'none' },
            ],
            { delay, duration: 850 },
        ),
    );
    countNumbers(element, delay + 100, stage);
};

const drawDivider = (
    element: HTMLElement,
    delay: number,
    stage: Stage,
): void => {
    const style = getComputedStyle(element);
    const isBottom = parseFloat(style.borderBottomWidth) > 0;
    const width = isBottom ? style.borderBottomWidth : style.borderTopWidth;
    if (parseFloat(width) === 0) {
        return;
    }

    const color = isBottom ? style.borderBottomColor : style.borderTopColor;
    const previous = element.style.cssText;
    Object.assign(element.style, {
        backgroundClip: 'border-box',
        backgroundImage: `linear-gradient(${color}, ${color})`,
        backgroundOrigin: 'border-box',
        backgroundPosition: isBottom ? '0 100%' : '0 0',
        backgroundRepeat: 'no-repeat',
        [isBottom ? 'borderBottomColor' : 'borderTopColor']: 'transparent',
    });
    stage.onClear(() => {
        element.style.cssText = previous;
    });
    stage.add(
        play(
            element,
            [
                { backgroundSize: `0% ${width}` },
                { backgroundSize: `100% ${width}` },
            ],
            {
                delay,
                duration: 1000,
                easing: Easing.Glide,
                fill: 'both',
            },
        ),
    );
};

const isPicture = (element: Element): boolean =>
    element.matches('img') ||
    (element.querySelector('img') !== null &&
        element.textContent?.trim() === '');

const row = (element: HTMLElement, delay: number, stage: Stage): void => {
    drawDivider(element, delay, stage);
    [...element.children].forEach((part, order) => {
        if (isPicture(part)) {
            return;
        }

        stage.add(
            part.matches('[data-mino-drawing]')
                ? play(part, [{ opacity: 0 }], {
                      delay: delay + 80,
                      duration: 250,
                  })
                : play(part, [{ opacity: 0, transform: 'translateX(-26px)' }], {
                      delay: delay + 120 + order * 70,
                      duration: 750,
                  }),
        );
    });
    countNumbers(element, delay + 100, stage);
};

const table = (element: HTMLElement, delay: number, stage: Stage): void => {
    element.querySelectorAll('tr').forEach((line, lineOrder) => {
        [...line.children].forEach((cell, order) => {
            stage.add(
                play(cell, [{ opacity: 0, transform: 'translateX(-22px)' }], {
                    delay:
                        delay +
                        Math.min(lineOrder, LAST_TABLE_STEP) * 75 +
                        order * 40,
                }),
            );
        });
    });
};

const form = (element: HTMLElement, delay: number, stage: Stage): void => {
    stage.add(
        play(element, [{ opacity: 0, transform: 'translateY(80px)' }], {
            delay,
            duration: 750,
        }),
    );
    const fields = [...element.querySelectorAll<HTMLElement>(FIELDS)].filter(
        (field) =>
            field.offsetWidth > 0 &&
            field.parentElement?.closest('label, button, a') === null,
    );
    fields.forEach((field, order) => {
        stage.add(
            play(field, [{ opacity: 0, transform: 'translateY(18px)' }], {
                delay: delay + 260 + order * 55,
            }),
        );
    });
};

export const ENTRANCES: Readonly<Record<EntranceEffect, Entrance>> = {
    [EntranceEffect.Card]: { drawingDelay: 260, enter: card, step: 110 },
    [EntranceEffect.Form]: { drawingDelay: 260, enter: form, step: 80 },
    [EntranceEffect.Rise]: { drawingDelay: 0, enter: rise, step: 80 },
    [EntranceEffect.Row]: { drawingDelay: 80, enter: row, step: 130 },
    [EntranceEffect.Table]: { drawingDelay: 80, enter: table, step: 80 },
    [EntranceEffect.Title]: { drawingDelay: 0, enter: title, step: 80 },
};

export function playEntrance(
    element: HTMLElement,
    effect: EntranceEffect,
    delay: number,
    stage: Stage,
): void {
    const { drawingDelay, enter } = ENTRANCES[effect];
    enter(element, delay, stage);
    if (effect === EntranceEffect.Title) {
        return;
    }

    openPhotos(element, delay + 80, stage);
    rollDigits(element, delay + 250, stage);
    fillBars(element, delay + 450, stage);
    popIn(element, delay + 700, stage);
    enterDrawings(element, delay + drawingDelay, stage);
}
