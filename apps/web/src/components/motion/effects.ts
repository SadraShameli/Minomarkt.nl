import { pixelsOf } from '~/lib/pixels-of';

import { Easing } from './timing';

export const EntranceEffect = {
    Card: 'card',
    Contents: 'contents',
    Dish: 'dish',
    Drawing: 'drawing',
    Fold: 'fold',
    Form: 'form',
    Pop: 'pop',
    Rise: 'rise',
    Row: 'row',
    Slide: 'slide',
    Table: 'table',
    Tile: 'tile',
    Title: 'title',
} as const;

export type EntranceEffect =
    (typeof EntranceEffect)[keyof typeof EntranceEffect];

interface PartsMove {
    readonly easing?: Easing;
    readonly from: string;
    readonly parts: string;
    readonly step: number;
    readonly time: number;
    readonly wait: number;
}

export interface Entrance {
    readonly classes?: string;
    readonly drawingWait?: number;
    readonly hasLine?: boolean;
    readonly moves?: readonly PartsMove[];
    readonly step: number;
    readonly time: number;
}

interface Timing {
    readonly delay: number;
    readonly duration: number;
    readonly easing?: Easing | undefined;
    readonly fill?: FillMode;
}

const LINE_GAP = 8;
const LONGEST_ROUND = 600;
const BEAT = 40;
const LAST_BEAT = 24;

const WHOLE_TITLE = {
    from: 'translateY(30px)',
    step: 0,
    time: 750,
    wait: 0,
} as const;

const FIELD =
    ':is([data-field-part], [data-slot="field"], [data-slot="input-group"], label, legend, button, a, input:not([type="hidden"]), select, textarea)';

export const ENTRANCES: Readonly<Record<EntranceEffect, Entrance>> = {
    [EntranceEffect.Card]: {
        classes:
            'entering:animate-enter-card [--enter-y:70px] in-data-[slot=carousel-content]:[--enter-x:90px] in-data-[slot=carousel-content]:[--enter-y:0px]',
        drawingWait: 260,
        step: 110,
        time: 850,
    },
    [EntranceEffect.Contents]: {
        classes: 'entering:animate-enter-move [--enter-x:20px] [--enter-y:0px]',
        moves: [
            {
                from: 'translateX(calc(20px * var(--forward)))',
                parts: 'nav li',
                step: 28,
                time: 420,
                wait: 60,
            },
        ],
        step: 0,
        time: 500,
    },
    [EntranceEffect.Dish]: {
        hasLine: true,
        moves: [
            {
                from: 'translateX(calc(-24px * var(--forward)))',
                parts: ':scope > :first-child',
                step: 0,
                time: 420,
                wait: 0,
            },
            {
                easing: Easing.Spring,
                from: 'scale(0.4)',
                parts: ':scope > :nth-child(2) :is(button, p)',
                step: 45,
                time: 420,
                wait: 90,
            },
        ],
        step: 35,
        time: 420,
    },
    [EntranceEffect.Drawing]: { step: 0, time: 0 },
    [EntranceEffect.Fold]: {
        classes: 'entering:animate-enter-unroll',
        moves: [
            {
                from: 'translateX(calc(-20px * var(--forward)))',
                parts: '[data-fold-words] > *',
                step: 40,
                time: 420,
                wait: 80,
            },
        ],
        step: 40,
        time: 480,
    },
    [EntranceEffect.Form]: {
        classes: 'entering:animate-enter-move [--enter-y:80px]',
        drawingWait: 260,
        moves: [
            {
                from: 'translateY(18px)',
                parts: `${FIELD}:not(${FIELD} *)`,
                step: 55,
                time: 600,
                wait: 260,
            },
        ],
        step: 80,
        time: 750,
    },
    [EntranceEffect.Pop]: {
        classes: 'entering:animate-enter-pop',
        step: 90,
        time: 600,
    },
    [EntranceEffect.Rise]: {
        classes: 'entering:animate-enter-move',
        step: 80,
        time: 750,
    },
    [EntranceEffect.Row]: {
        classes: 'entering:animate-enter-fade',
        drawingWait: 80,
        hasLine: true,
        moves: [
            {
                from: 'translateX(calc(-26px * var(--forward)))',
                parts: ':scope > :not([data-drawing], img, :has(img))',
                step: 70,
                time: 750,
                wait: 120,
            },
        ],
        step: 130,
        time: 250,
    },
    [EntranceEffect.Slide]: {
        classes:
            'entering:animate-enter-move [--enter-x:-26px] [--enter-y:0px]',
        step: 35,
        time: 420,
    },
    [EntranceEffect.Table]: {
        drawingWait: 80,
        moves: [
            {
                from: 'translateX(calc(-22px * var(--forward)))',
                parts: 'tr',
                step: 75,
                time: 600,
                wait: 0,
            },
        ],
        step: 80,
        time: 600,
    },
    [EntranceEffect.Tile]: {
        classes: 'entering:animate-enter-card [--enter-y:70px]',
        moves: [
            {
                from: 'translateY(-36px) scale(0.5)',
                parts: '[data-packed] > li',
                step: 80,
                time: 700,
                wait: 250,
            },
            {
                from: 'translateX(calc(-30px * var(--forward)))',
                parts: '[data-saving]',
                step: 0,
                time: 600,
                wait: 350,
            },
        ],
        step: 80,
        time: 900,
    },
    [EntranceEffect.Title]: { step: 80, time: 900 },
};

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

export function playParts(
    parts: readonly Element[],
    start: number,
    { easing, from, step, time, wait }: Omit<PartsMove, 'parts'>,
): Animation[] {
    const pace = Math.min(step, LONGEST_ROUND / parts.length);

    return parts.map((part, place) =>
        play(part, [{ opacity: 0, transform: from }, {}], {
            delay: start + wait + place * pace,
            duration: time,
            easing,
        }),
    );
}

function drawLine(element: HTMLElement, delay: number): Animation[] {
    const style = getComputedStyle(element);
    const side = pixelsOf(style.borderBottomWidth) > 0 ? 'Bottom' : 'Top';
    const width = style[`border${side}Width`];
    if (pixelsOf(width) === 0) {
        return [];
    }
    const color = style[`border${side}Color`];
    const line: Keyframe = {
        [`border${side}Color`]: 'transparent',
        backgroundClip: 'border-box',
        backgroundImage: `linear-gradient(${color}, ${color})`,
        backgroundOrigin: 'border-box',
        backgroundPosition: side === 'Bottom' ? '0 100%' : '0 0',
        backgroundRepeat: 'no-repeat',
    };

    return [
        play(
            element,
            ['0%', '100%'].map((drawn) => ({
                ...line,
                backgroundSize: `${drawn} ${width}`,
            })),
            { delay, duration: 1000, easing: Easing.Glide },
        ),
    ];
}

function wordsOf(element: HTMLElement): HTMLElement[] {
    return [...element.querySelectorAll<HTMLElement>('[data-letters]')];
}

function timeWords(words: readonly HTMLElement[]): void {
    const tops = words.map((word) => word.parentElement?.offsetTop ?? 0);
    let line = -1;
    let lineTop = -Infinity;
    let place = 0;
    for (const [index, word] of words.entries()) {
        const top = tops[index] ?? 0;
        if (Math.abs(top - lineTop) > LINE_GAP) {
            line += 1;
            lineTop = top;
            place = 0;
        }
        word.style.setProperty('--word-wait', `${line * 110 + place * 45}ms`);
        place += 1;
    }
}

export function moveInside(
    element: HTMLElement,
    effect: EntranceEffect,
    wait: number,
): Animation[] {
    const { hasLine = false, moves = [] } = ENTRANCES[effect];
    if (effect === EntranceEffect.Title) {
        const words = wordsOf(element);
        if (words.length === 0) {
            return playParts([element], wait, WHOLE_TITLE);
        }
        timeWords(words);
    }

    return [
        ...(hasLine ? drawLine(element, wait) : []),
        ...moves.flatMap((move) =>
            playParts(
                [...element.querySelectorAll(move.parts)].filter((part) =>
                    part.checkVisibility(),
                ),
                wait,
                move,
            ),
        ),
    ];
}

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
