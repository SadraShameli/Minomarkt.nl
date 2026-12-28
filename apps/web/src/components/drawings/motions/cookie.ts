import type { Movement } from './movement';
import {
    lift,
    movePart,
    moveParts,
    moveWhole,
    partsOf,
    sway,
    whenEnded,
} from './parts';

const CRUMB = 'crumb';
const WHOLE_COOKIE = 'whole-cookie';
const BITE = 'bite';
const MIDDLE = '47% 48%';
const FIRST_BITE = 640;
const BITE_STEP = 220;

const CRUMB_FALLS = [
    { duration: 450, from: '-26px 28px' },
    { duration: 500, from: '-34px 10px' },
];

function biteStart(delay: number, order: number): number {
    return delay + FIRST_BITE + order * BITE_STEP;
}

function rollIn(drawing: SVGSVGElement, delay: number): Animation[] {
    return moveWhole(
        drawing,
        [
            {
                transform:
                    'translateX(calc(125% * var(--forward))) rotate(calc(145deg * var(--forward)))',
            },
            {
                easing: 'ease-in-out',
                offset: 0.8,
                transform:
                    'translateX(calc(-10px * var(--forward))) rotate(calc(-6deg * var(--forward)))',
            },
            { transform: 'none' },
        ],
        {
            delay,
            duration: 700,
            easing: 'cubic-bezier(0.2, 0.6, 0.3, 1)',
            origin: MIDDLE,
        },
    );
}

function dropCrumbs(drawing: SVGSVGElement, delay: number): Animation[] {
    return partsOf(drawing, CRUMB).flatMap((crumb, order) => {
        const fall = CRUMB_FALLS[order];

        return fall
            ? movePart(crumb, [{ opacity: 0, translate: fall.from }], {
                  delay: biteStart(delay, order) + 40,
                  duration: fall.duration,
              })
            : [];
    });
}

function flinch(
    drawing: SVGSVGElement,
    delay: number,
    order: number,
): Animation[] {
    return moveWhole(
        drawing,
        [
            { transform: 'none' },
            {
                offset: 0.3,
                transform: `translateX(-7px) rotate(${order - 5}deg)`,
            },
            { transform: 'none' },
        ],
        {
            delay,
            duration: 220,
            easing: 'ease-out',
            fill: 'none',
            origin: MIDDLE,
        },
    );
}

function takeBites(drawing: SVGSVGElement, delay: number): Animation[] {
    const [whole] = partsOf(drawing, WHOLE_COOKIE);
    if (!whole) {
        return [];
    }
    whole.style.display = 'inline';
    const bites = partsOf(drawing, BITE).map((bite, order) =>
        movePart(bite, [{ transform: 'scale(0)' }], {
            delay: biteStart(delay, order),
            duration: 110,
            easing: 'ease-in',
            origin: '70% 50%',
        }),
    );
    const last = bites.at(-1);
    if (last) {
        whenEnded(last, () => {
            whole.style.display = '';
        });
    }

    return [
        ...bites,
        ...bites.flatMap((_, order) =>
            flinch(drawing, biteStart(delay, order), order),
        ),
    ];
}

export const cookie: Movement = {
    enter: (drawing, delay) => [
        ...dropCrumbs(drawing, delay),
        ...rollIn(drawing, delay),
        ...takeBites(drawing, delay),
    ],
    hover: (drawing) => [
        ...sway(drawing, [-13, 9, -4], { duration: 1200, origin: '45% 55%' }),
        ...moveParts(drawing, CRUMB, lift(9, -9), {
            duration: 1100,
            easing: 'linear',
        }),
    ],
    parts: [CRUMB, WHOLE_COOKIE, BITE],
};
