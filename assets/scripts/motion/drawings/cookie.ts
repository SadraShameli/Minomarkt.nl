import wholeCookie from '~/icons/drawings/whole-cookie.svg?raw';
import { play, whenEnded } from '~/scripts/motion/timing';

import type { Drawing } from './drawing';

import { lift, moveParts, moveWhole, sway } from './parts';

const COOKIE = 2;
const CRUMBS = [8, 9] as const;
const MIDDLE = '47% 48%';
const BITES = [640, 860, 1080] as const;

function bounce(
    start: string,
    top: string,
    rebound: string,
): readonly Keyframe[] {
    return [
        { opacity: 0, translate: start },
        { easing: 'ease-in', offset: 0.45, opacity: 1, translate: top },
        { easing: 'ease-out', offset: 0.8, opacity: 1, translate: '0 0' },
        { easing: 'ease-in', offset: 0.9, translate: rebound },
        { translate: '0 0' },
    ];
}

function takeBites(svg: SVGSVGElement, delay: number): Animation[] {
    svg.children[COOKIE]?.insertAdjacentHTML('afterend', wholeCookie);
    const whole = svg.children[COOKIE + 1];
    const bites = [
        ...(whole?.querySelectorAll<SVGElement>('mask circle') ?? []),
    ];

    return bites.flatMap((bite, order) => {
        const start = delay + (BITES[order] ?? 0);
        bite.style.transformBox = 'fill-box';
        bite.style.transformOrigin = '70% 30%';
        const opening = play(bite, [{ transform: 'scale(0)' }], {
            delay: start,
            duration: 110,
            easing: 'ease-in',
        });
        if (order === bites.length - 1) {
            whenEnded(opening, () => whole?.remove());
        }

        return [
            opening,
            ...moveWhole(
                svg,
                [
                    { transform: 'none' },
                    {
                        offset: 0.3,
                        transform: `translate(-7px, 5px) rotate(${String(order - 5)}deg)`,
                    },
                    { transform: 'none' },
                ],
                {
                    delay: start,
                    duration: 220,
                    easing: 'ease-out',
                    fill: 'none',
                    origin: MIDDLE,
                },
            ),
        ];
    });
}

export const cookie: Drawing = {
    enter: (svg, delay) => [
        ...moveParts(
            svg,
            [CRUMBS[0]],
            bounce('-26px 28px', '10px -34px', '0 -7px'),
            { delay: delay + BITES[0] + 40, duration: 650, easing: 'ease-out' },
        ),
        ...moveParts(
            svg,
            [CRUMBS[1]],
            bounce('-34px 10px', '14px -40px', '0 -8px'),
            { delay: delay + BITES[1] + 40, duration: 700, easing: 'ease-out' },
        ),
        ...moveWhole(
            svg,
            [
                { transform: 'translateX(125%) rotate(145deg)' },
                {
                    easing: 'ease-in-out',
                    offset: 0.8,
                    transform: 'translateX(-10px) rotate(-6deg)',
                },
                { transform: 'none' },
            ],
            {
                delay,
                duration: 700,
                easing: 'cubic-bezier(0.2, 0.6, 0.3, 1)',
                origin: MIDDLE,
            },
        ),
        ...takeBites(svg, delay),
    ],
    hover: (svg) => [
        ...sway(svg, [-13, 9, -4], { duration: 1200, origin: '45% 55%' }),
        ...moveParts(svg, CRUMBS, lift(9, -9), {
            duration: 1100,
            easing: 'linear',
        }),
    ],
};
