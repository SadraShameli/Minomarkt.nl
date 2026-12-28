import type { Movement } from './movement';
import { CENTRE, drawLine, moveParts } from './parts';

const MAP = 'map';
const ROAD = 'road';
const SHADOW = 'shadow';
const PIN = 'pin';
const PIN_POINT = '88px 124px';
const SMALL: Keyframe[] = [{ opacity: 0, transform: 'scale(0)' }];
const JUMP = { duration: 1000, easing: 'linear' };

export const route: Movement = {
    enter: (drawing, delay) => [
        ...moveParts(drawing, MAP, [{ opacity: 0, translate: '0 24px' }], {
            delay: delay + 100,
        }),
        ...drawLine(drawing, ROAD, { delay: delay + 400, duration: 600 }),
        ...moveParts(drawing, SHADOW, SMALL, {
            delay: delay + 750,
            duration: 500,
            origin: CENTRE,
        }),
        ...moveParts(drawing, PIN, SMALL, {
            box: 'view-box',
            delay: delay + 700,
            origin: PIN_POINT,
        }),
    ],
    hover: (drawing) => [
        ...moveParts(
            drawing,
            PIN,
            [
                { easing: 'ease-out', translate: '0 0' },
                { easing: 'ease-in', offset: 0.35, translate: '0 -24px' },
                { easing: 'ease-out', offset: 0.65, translate: '0 0' },
                { easing: 'ease-in', offset: 0.82, translate: '0 -6px' },
                { translate: '0 0' },
            ],
            JUMP,
        ),
        ...moveParts(
            drawing,
            SHADOW,
            [
                { easing: 'ease-out', transform: 'none' },
                { easing: 'ease-in', offset: 0.35, transform: 'scale(0.55)' },
                { easing: 'ease-out', offset: 0.65, transform: 'none' },
                { easing: 'ease-in', offset: 0.82, transform: 'scale(0.88)' },
                { transform: 'none' },
            ],
            { ...JUMP, origin: CENTRE },
        ),
    ],
    parts: [MAP, ROAD, SHADOW, PIN],
};
