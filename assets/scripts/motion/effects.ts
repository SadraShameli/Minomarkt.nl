import type { Stage } from './stage';

import { countUp } from './count-up';
import {
    countNumbers,
    fillBars,
    openPhotos,
    popIn,
    rollDigits,
} from './details';
import { enterMap } from './map';
import { enterDrawings } from './play-drawings';
import { joinWords, SplitUnit, splitText } from './split-text';
import { Easing, play } from './timing';

export enum EntranceEffect {
    Card = 'card',
    Choice = 'choice',
    Contents = 'contents',
    Dish = 'dish',
    Drawing = 'drawing',
    Fold = 'fold',
    Form = 'form',
    Heading = 'heading',
    Item = 'item',
    Lead = 'lead',
    Map = 'map',
    Pop = 'pop',
    Rise = 'rise',
    Row = 'row',
    Table = 'table',
    Text = 'text',
    Title = 'title',
    Topic = 'topic',
    Unroll = 'unroll',
}

export enum EntranceStart {
    AtEdge,
    Inside,
}

type Enter = (element: HTMLElement, delay: number, stage: Stage) => void;

interface Entrance {
    enter: Enter;
    step: number;
    drawingDelay: number;
    isImmediate?: boolean;
    start: EntranceStart;
}

const DISH_PRICES = 'button, p';
const CLIPPING_ROW = '.mino-moving-row';
const LINE_GAP = 8;
const LAST_TABLE_STEP = 12;
const READING = 420;
const SWITCH = '[data-mino-switch]';
const FIELD_PART = '[data-mino-field-part]';
const FIELDS = `${FIELD_PART}, label, input:not([type="hidden"]), select, textarea, button, a, legend`;
const WHOLE_FIELDS = `${FIELD_PART}, label, button, a`;
const FIELD_STEP = 55;
const FIELDS_TIME = 450;

const rise = (element: HTMLElement, delay: number, stage: Stage): void => {
    stage.add(
        play(element, [{ opacity: 0, transform: 'translateY(30px)' }], {
            delay,
            duration: 750,
        }),
    );
    countNumbers(element, delay + 100, stage);
};

const fade = (element: HTMLElement, delay: number, stage: Stage): void => {
    stage.add(play(element, [{ opacity: 0 }], { delay, duration: READING }));
};

const title = (element: HTMLElement, delay: number, stage: Stage): void => {
    joinWords(element);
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
    const start = element.closest(CLIPPING_ROW) ? 'none' : 'translateY(70px)';
    stage.add(
        play(
            element,
            [
                { opacity: 0, transform: start },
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

const hasOwnText = (element: Element): boolean =>
    [...element.childNodes].some(
        (node) => node instanceof Text && node.data.trim() !== '',
    );

const formParts = (element: Element): Element[] =>
    [...element.children].flatMap((part) =>
        !part.matches(WHOLE_FIELDS) &&
        part.querySelector(FIELDS) !== null &&
        !hasOwnText(part)
            ? formParts(part)
            : [part],
    );

const form = (element: HTMLElement, delay: number, stage: Stage): void => {
    stage.add(
        play(element, [{ opacity: 0, transform: 'translateY(80px)' }], {
            delay,
            duration: 750,
        }),
    );
    const parts = formParts(element).filter(
        (part) => part.getClientRects().length > 0,
    );
    const step = Math.min(FIELD_STEP, FIELDS_TIME / parts.length);
    parts.forEach((part, order) => {
        stage.add(
            play(part, [{ opacity: 0, transform: 'translateY(18px)' }], {
                delay: delay + 260 + order * step,
            }),
        );
    });
};

const pop = (element: HTMLElement, delay: number, stage: Stage): void => {
    stage.add(
        play(
            element,
            [{ opacity: 0, transform: 'translateY(18px) scale(0.6)' }],
            { delay: delay + 150, easing: Easing.Spring },
        ),
    );
};

const slide = (
    element: Element,
    distance: number,
    delay: number,
    stage: Stage,
    duration = READING,
): void => {
    stage.add(
        play(
            element,
            [{ opacity: 0, transform: `translateX(${String(distance)}px)` }],
            { delay, duration },
        ),
    );
};

const climb = (
    element: HTMLElement,
    distance: number,
    delay: number,
    stage: Stage,
): void => {
    stage.add(
        play(
            element,
            [{ opacity: 0, transform: `translateY(${String(distance)}px)` }],
            { delay, duration: READING },
        ),
    );
};

const item = (element: HTMLElement, delay: number, stage: Stage): void => {
    slide(element, 22, delay, stage);
    stage.add(
        play(element, [{ scale: 0 }, { scale: 1 }], {
            delay: delay + 60,
            duration: READING,
            easing: Easing.Spring,
            pseudoElement: '::before',
        }),
    );
};

const dish = (element: HTMLElement, delay: number, stage: Stage): void => {
    drawDivider(element, delay, stage);
    const [name, prices] = element.children;
    if (name) {
        slide(name, -24, delay, stage);
    }
    prices?.querySelectorAll(DISH_PRICES).forEach((price, order) => {
        stage.add(
            play(price, [{ opacity: 0, transform: 'scale(0.4)' }], {
                delay: delay + 90 + order * 45,
                duration: READING,
                easing: Easing.Spring,
            }),
        );
    });
};

const foldingRow = (
    element: HTMLElement,
    delay: number,
    stage: Stage,
): void => {
    const round = `round ${getComputedStyle(element).borderRadius}`;
    stage.add(
        play(
            element,
            [
                { clipPath: `inset(0 100% 0 0 ${round})` },
                { clipPath: `inset(0 0 0 0 ${round})` },
            ],
            { delay, duration: 480, easing: Easing.Glide },
        ),
    );
    element.querySelectorAll('summary > div > *').forEach((part, order) => {
        slide(part, -20, delay + 80 + order * 40, stage);
    });
};

const choice = (element: HTMLElement, delay: number, stage: Stage): void => {
    climb(element, 26, delay, stage);
    for (const knob of element.querySelectorAll(SWITCH)) {
        stage.add(
            play(
                knob,
                [
                    { composite: 'add', translate: '0' },
                    { composite: 'add', offset: 0.35, translate: '9px' },
                    { composite: 'add', offset: 0.7, translate: '-2px' },
                    { composite: 'add', translate: '0' },
                ],
                {
                    delay: delay + 160,
                    duration: 520,
                    easing: 'ease-in-out',
                    pseudoElement: '::before',
                },
            ),
        );
    }
};

const contents = (element: HTMLElement, delay: number, stage: Stage): void => {
    slide(element, 20, delay, stage, 500);
    element.querySelectorAll('nav li').forEach((entry, order) => {
        slide(entry, 20, delay + 60 + order * 28, stage);
    });
};

export const ENTRANCES: Readonly<Record<EntranceEffect, Entrance>> = {
    [EntranceEffect.Card]: {
        drawingDelay: 260,
        enter: card,
        start: EntranceStart.Inside,
        step: 110,
    },
    [EntranceEffect.Choice]: {
        drawingDelay: 0,
        enter: choice,
        start: EntranceStart.AtEdge,
        step: 50,
    },
    [EntranceEffect.Contents]: {
        drawingDelay: 0,
        enter: contents,
        isImmediate: true,
        start: EntranceStart.Inside,
        step: 0,
    },
    [EntranceEffect.Dish]: {
        drawingDelay: 0,
        enter: dish,
        start: EntranceStart.AtEdge,
        step: 35,
    },
    [EntranceEffect.Drawing]: {
        drawingDelay: 0,
        enter: () => undefined,
        isImmediate: true,
        start: EntranceStart.Inside,
        step: 0,
    },
    [EntranceEffect.Fold]: {
        drawingDelay: 0,
        enter: foldingRow,
        start: EntranceStart.AtEdge,
        step: 40,
    },
    [EntranceEffect.Form]: {
        drawingDelay: 260,
        enter: form,
        start: EntranceStart.Inside,
        step: 80,
    },
    [EntranceEffect.Heading]: {
        drawingDelay: 0,
        enter: title,
        start: EntranceStart.AtEdge,
        step: 40,
    },
    [EntranceEffect.Item]: {
        drawingDelay: 0,
        enter: item,
        start: EntranceStart.AtEdge,
        step: 35,
    },
    [EntranceEffect.Lead]: {
        drawingDelay: 0,
        enter: rise,
        start: EntranceStart.Inside,
        step: 40,
    },
    [EntranceEffect.Map]: {
        drawingDelay: 0,
        enter: enterMap,
        start: EntranceStart.Inside,
        step: 110,
    },
    [EntranceEffect.Pop]: {
        drawingDelay: 0,
        enter: pop,
        start: EntranceStart.Inside,
        step: 90,
    },
    [EntranceEffect.Rise]: {
        drawingDelay: 0,
        enter: rise,
        start: EntranceStart.Inside,
        step: 80,
    },
    [EntranceEffect.Row]: {
        drawingDelay: 80,
        enter: row,
        start: EntranceStart.Inside,
        step: 130,
    },
    [EntranceEffect.Table]: {
        drawingDelay: 80,
        enter: table,
        start: EntranceStart.Inside,
        step: 80,
    },
    [EntranceEffect.Text]: {
        drawingDelay: 0,
        enter: (element, delay, stage) => climb(element, 22, delay, stage),
        start: EntranceStart.AtEdge,
        step: 30,
    },
    [EntranceEffect.Title]: {
        drawingDelay: 0,
        enter: title,
        start: EntranceStart.Inside,
        step: 80,
    },
    [EntranceEffect.Topic]: {
        drawingDelay: 0,
        enter: (element, delay, stage) => slide(element, -26, delay, stage),
        start: EntranceStart.AtEdge,
        step: 30,
    },
    [EntranceEffect.Unroll]: {
        drawingDelay: 0,
        enter: fade,
        start: EntranceStart.Inside,
        step: 80,
    },
};

export function playEntrance(
    element: HTMLElement,
    effect: EntranceEffect,
    delay: number,
    stage: Stage,
): void {
    const { drawingDelay, enter } = ENTRANCES[effect];
    enter(element, delay, stage);
    if (enter === title) {
        return;
    }

    openPhotos(element, delay + 80, stage);
    rollDigits(element, delay + 250, stage);
    fillBars(element, delay + 450, stage);
    popIn(element, delay + 700, stage);
    enterDrawings(element, delay + drawingDelay, stage);
}
