import { pixelsOf } from '~/lib/pixels-of';

import { Easing } from './timing';

export const EntranceEffect = {
    Card: 'card',
    Choice: 'choice',
    Contents: 'contents',
    Dish: 'dish',
    Drawing: 'drawing',
    Fold: 'fold',
    Form: 'form',
    Heading: 'heading',
    Item: 'item',
    Lead: 'lead',
    Map: 'map',
    Pop: 'pop',
    Rise: 'rise',
    Row: 'row',
    Table: 'table',
    Text: 'text',
    Title: 'title',
    Topic: 'topic',
    Unroll: 'unroll',
} as const;

export type EntranceEffect =
    (typeof EntranceEffect)[keyof typeof EntranceEffect];

type MoveInside = (element: HTMLElement, wait: number) => Animation[];

interface Entrance {
    readonly classes?: string;
    readonly drawingDelay: number;
    readonly isImmediate: boolean;
    readonly moveInside?: MoveInside;
    readonly startsAtEdge: boolean;
    readonly step: number;
    readonly time: number;
}

interface Timing {
    readonly delay: number;
    readonly duration: number;
    readonly easing?: Easing;
    readonly pseudoElement?: string;
}

const READING_TIME = 420;
const LINE_GAP = 8;
const LAST_TABLE_ROW = 12;
const FIELD_STEP = 55;
const FIELDS_TIME = 450;
const PIN_WAIT = 700;
const BEAT = 40;
const LAST_BEAT = 24;

const Inside = {
    Drawing: '[data-drawing]',
    FoldWords: '[data-fold-words] > *',
    Letters: '[data-letters]',
    Link: 'nav li',
    Pin: '[data-map-pin]',
    Price: 'button, p',
    Route: '[data-map-route]',
    SwitchKnob: '[data-slot="switch-thumb"]',
    TableRow: 'tr',
    WholeField:
        '[data-field-part], [data-slot="input-group"], label, button, a',
} as const;

const FIELDS = `${Inside.WholeField}, input:not([type="hidden"]), select, textarea, legend`;

export function play(
    element: Element,
    keyframes: Keyframe[],
    { easing = Easing.Soft, ...timing }: Timing,
): Animation {
    return element.animate(keyframes, {
        easing: `cubic-bezier(${easing.join(', ')})`,
        fill: 'backwards',
        ...timing,
    });
}

function comeFrom(transform: string): Keyframe[] {
    return [{ opacity: 0, transform }, {}];
}

function drawLine(element: HTMLElement, delay: number): Animation[] {
    const style = getComputedStyle(element);
    const isBottom = pixelsOf(style.borderBottomWidth) > 0;
    const width = isBottom ? style.borderBottomWidth : style.borderTopWidth;
    if (pixelsOf(width) === 0) {
        return [];
    }
    const color = isBottom ? style.borderBottomColor : style.borderTopColor;
    const line: Keyframe = {
        backgroundClip: 'border-box',
        backgroundImage: `linear-gradient(${color}, ${color})`,
        backgroundOrigin: 'border-box',
        backgroundPosition: isBottom ? '0 100%' : '0 0',
        backgroundRepeat: 'no-repeat',
        [isBottom ? 'borderBottomColor' : 'borderTopColor']: 'transparent',
    };

    return [
        play(
            element,
            [
                { ...line, backgroundSize: `0% ${width}` },
                { ...line, backgroundSize: `100% ${width}` },
            ],
            { delay, duration: 1000, easing: Easing.Glide },
        ),
    ];
}

function moveLetters(element: HTMLElement): Animation[] {
    const letters = [...element.querySelectorAll<HTMLElement>(Inside.Letters)];
    const tops = letters.map((word) => word.parentElement?.offsetTop ?? 0);
    let line = -1;
    let lineTop = Number.NEGATIVE_INFINITY;
    let place = 0;
    for (const [index, word] of letters.entries()) {
        const top = tops[index] ?? 0;
        if (Math.abs(top - lineTop) > LINE_GAP) {
            line += 1;
            lineTop = top;
            place = 0;
        }
        word.style.setProperty('--word-wait', `${line * 110 + place * 45}ms`);
        place += 1;
    }

    return [];
}

function isPicture(element: Element): boolean {
    return (
        element.matches('img') ||
        (element.querySelector('img') !== null &&
            element.textContent.trim() === '')
    );
}

function moveRow(element: HTMLElement, wait: number): Animation[] {
    const parts = [...element.children].flatMap((part, place) => {
        if (isPicture(part)) {
            return [];
        }

        return part.matches(Inside.Drawing)
            ? play(part, [{ opacity: 0 }, {}], {
                  delay: wait + 80,
                  duration: 250,
              })
            : play(part, comeFrom('translateX(-26px)'), {
                  delay: wait + 120 + place * 70,
                  duration: 750,
              });
    });

    return [...drawLine(element, wait), ...parts];
}

function moveTable(element: HTMLElement, wait: number): Animation[] {
    return [...element.querySelectorAll(Inside.TableRow)].map((row, place) =>
        play(row, comeFrom('translateX(-22px)'), {
            delay: wait + Math.min(place, LAST_TABLE_ROW) * 75,
            duration: 600,
        }),
    );
}

function hasOwnText(element: Element): boolean {
    return [...element.childNodes].some(
        (node) => node instanceof Text && node.data.trim() !== '',
    );
}

function fieldsOf(element: Element): Element[] {
    return [...element.children].flatMap((part) =>
        !part.matches(Inside.WholeField) &&
        part.querySelector(FIELDS) !== null &&
        !hasOwnText(part)
            ? fieldsOf(part)
            : [part],
    );
}

function moveFields(element: HTMLElement, wait: number): Animation[] {
    const fields = fieldsOf(element).filter(
        (field) => field.getClientRects().length > 0,
    );
    const step = Math.min(FIELD_STEP, FIELDS_TIME / fields.length);

    return fields.map((field, place) =>
        play(field, comeFrom('translateY(18px)'), {
            delay: wait + 260 + place * step,
            duration: 600,
        }),
    );
}

function moveDish(element: HTMLElement, wait: number): Animation[] {
    const [name, prices] = element.children;
    const words = name
        ? [
              play(name, comeFrom('translateX(-24px)'), {
                  delay: wait,
                  duration: READING_TIME,
              }),
          ]
        : [];
    const amounts = [...(prices?.querySelectorAll(Inside.Price) ?? [])].map(
        (price, place) =>
            play(price, comeFrom('scale(0.4)'), {
                delay: wait + 90 + place * 45,
                duration: READING_TIME,
                easing: Easing.Spring,
            }),
    );

    return [...drawLine(element, wait), ...words, ...amounts];
}

function openFold(element: HTMLElement, wait: number): Animation[] {
    const corner = `round ${getComputedStyle(element).borderRadius}`;
    const words = [...element.querySelectorAll(Inside.FoldWords)];

    return [
        play(
            element,
            [
                { clipPath: `inset(0 100% 0 0 ${corner})` },
                { clipPath: `inset(0 0 0 0 ${corner})` },
            ],
            { delay: wait, duration: 480, easing: Easing.Glide },
        ),
        ...words.map((word, place) =>
            play(word, comeFrom('translateX(-20px)'), {
                delay: wait + 80 + place * 40,
                duration: READING_TIME,
            }),
        ),
    ];
}

function nudgeSwitch(element: HTMLElement, wait: number): Animation[] {
    return [...element.querySelectorAll(Inside.SwitchKnob)].map((knob) =>
        knob.animate(
            [
                { translate: '0' },
                { offset: 0.35, translate: '9px' },
                { offset: 0.7, translate: '-2px' },
                { translate: '0' },
            ],
            {
                composite: 'add',
                delay: wait + 160,
                duration: 520,
                easing: 'ease-in-out',
            },
        ),
    );
}

function moveLinks(element: HTMLElement, wait: number): Animation[] {
    return [...element.querySelectorAll(Inside.Link)].map((link, place) =>
        play(link, comeFrom('translateX(20px)'), {
            delay: wait + 60 + place * 28,
            duration: READING_TIME,
        }),
    );
}

const pinGrowsAt = new WeakMap<HTMLElement, number>();

function growPin(map: HTMLElement): Animation[] {
    const pin = map.querySelector(Inside.Pin);
    const growsAt = pinGrowsAt.get(map) ?? 0;

    return pin
        ? [
              play(pin, [{ opacity: 0, scale: 0 }, {}], {
                  delay: Math.max(0, growsAt - performance.now()),
                  duration: 700,
              }),
          ]
        : [];
}

function growPinOnceDrawn(map: HTMLElement): void {
    const observer = new MutationObserver(() => {
        if (growPin(map).length > 0) {
            observer.disconnect();
        }
    });
    observer.observe(map, { childList: true, subtree: true });
}

function moveMap(element: HTMLElement, wait: number): Animation[] {
    const isFirstTime = !pinGrowsAt.has(element);
    pinGrowsAt.set(element, performance.now() + wait + PIN_WAIT);
    const pin = growPin(element);
    if (pin.length === 0 && isFirstTime) {
        growPinOnceDrawn(element);
    }
    const route = element.querySelector(Inside.Route);

    return route
        ? [
              ...pin,
              play(route, [{ opacity: 0, scale: 0.7 }, {}], {
                  delay: wait + 600,
                  duration: 700,
              }),
          ]
        : pin;
}

export const ENTRANCES: Readonly<Record<EntranceEffect, Entrance>> = {
    [EntranceEffect.Card]: {
        classes:
            'entering:animate-enter-card [--enter-y:70px] in-data-[slot=carousel-content]:[--enter-y:0px]',
        drawingDelay: 260,
        isImmediate: false,
        startsAtEdge: false,
        step: 110,
        time: 850,
    },
    [EntranceEffect.Choice]: {
        classes: 'entering:animate-enter-move [--enter-y:26px]',
        drawingDelay: 0,
        isImmediate: false,
        moveInside: nudgeSwitch,
        startsAtEdge: true,
        step: 50,
        time: READING_TIME,
    },
    [EntranceEffect.Contents]: {
        classes: 'entering:animate-enter-move [--enter-x:20px]',
        drawingDelay: 0,
        isImmediate: true,
        moveInside: moveLinks,
        startsAtEdge: false,
        step: 0,
        time: 500,
    },
    [EntranceEffect.Dish]: {
        drawingDelay: 0,
        isImmediate: false,
        moveInside: moveDish,
        startsAtEdge: true,
        step: 35,
        time: READING_TIME,
    },
    [EntranceEffect.Drawing]: {
        drawingDelay: 0,
        isImmediate: true,
        startsAtEdge: false,
        step: 0,
        time: 0,
    },
    [EntranceEffect.Fold]: {
        drawingDelay: 0,
        isImmediate: false,
        moveInside: openFold,
        startsAtEdge: true,
        step: 40,
        time: 480,
    },
    [EntranceEffect.Form]: {
        classes: 'entering:animate-enter-move [--enter-y:80px]',
        drawingDelay: 260,
        isImmediate: false,
        moveInside: moveFields,
        startsAtEdge: false,
        step: 80,
        time: 750,
    },
    [EntranceEffect.Heading]: {
        drawingDelay: 0,
        isImmediate: false,
        moveInside: moveLetters,
        startsAtEdge: true,
        step: 40,
        time: 900,
    },
    [EntranceEffect.Item]: {
        classes:
            'entering:animate-enter-move entering:before:animate-enter-dot [--enter-x:22px]',
        drawingDelay: 0,
        isImmediate: false,
        startsAtEdge: true,
        step: 35,
        time: READING_TIME,
    },
    [EntranceEffect.Lead]: {
        classes: 'entering:animate-enter-move [--enter-y:30px]',
        drawingDelay: 0,
        isImmediate: false,
        startsAtEdge: false,
        step: 40,
        time: 750,
    },
    [EntranceEffect.Map]: {
        classes: 'entering:animate-enter-move [--enter-y:90px]',
        drawingDelay: 0,
        isImmediate: false,
        moveInside: moveMap,
        startsAtEdge: false,
        step: 110,
        time: 1000,
    },
    [EntranceEffect.Pop]: {
        classes: 'entering:animate-enter-pop',
        drawingDelay: 0,
        isImmediate: false,
        startsAtEdge: false,
        step: 90,
        time: 600,
    },
    [EntranceEffect.Rise]: {
        classes: 'entering:animate-enter-move [--enter-y:30px]',
        drawingDelay: 0,
        isImmediate: false,
        startsAtEdge: false,
        step: 80,
        time: 750,
    },
    [EntranceEffect.Row]: {
        drawingDelay: 80,
        isImmediate: false,
        moveInside: moveRow,
        startsAtEdge: false,
        step: 130,
        time: 750,
    },
    [EntranceEffect.Table]: {
        drawingDelay: 80,
        isImmediate: false,
        moveInside: moveTable,
        startsAtEdge: false,
        step: 80,
        time: 600,
    },
    [EntranceEffect.Text]: {
        classes: 'entering:animate-enter-move [--enter-y:22px]',
        drawingDelay: 0,
        isImmediate: false,
        startsAtEdge: true,
        step: 30,
        time: READING_TIME,
    },
    [EntranceEffect.Title]: {
        drawingDelay: 0,
        isImmediate: false,
        moveInside: moveLetters,
        startsAtEdge: false,
        step: 80,
        time: 900,
    },
    [EntranceEffect.Topic]: {
        classes: 'entering:animate-enter-move [--enter-x:-26px]',
        drawingDelay: 0,
        isImmediate: false,
        startsAtEdge: true,
        step: 30,
        time: READING_TIME,
    },
    [EntranceEffect.Unroll]: {
        classes: 'entering:animate-enter-fade',
        drawingDelay: 0,
        isImmediate: false,
        startsAtEdge: false,
        step: 80,
        time: READING_TIME,
    },
};

export function waitOfBeat(beat: number): number {
    return beat * BEAT;
}

export function beatsOf(effects: readonly EntranceEffect[]): number[] {
    let wait = 0;

    return effects.map((effect) => {
        const beat = Math.min(Math.round(wait / BEAT), LAST_BEAT);
        wait += ENTRANCES[effect].step;

        return beat;
    });
}
