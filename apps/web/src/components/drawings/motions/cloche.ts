import type { Movement } from './movement';
import { liftCover, moveParts } from './parts';

const COVER = 'cover';
const COVER_FLOOR = '92px 130px';

export const cloche: Movement = {
    enter: (drawing, delay) =>
        moveParts(
            drawing,
            COVER,
            [0, -5, 4, -2, 0].map((turn) => ({
                easing: 'ease-in-out',
                transform: `rotate(${turn}deg)`,
            })),
            {
                box: 'view-box',
                delay: delay + 250,
                duration: 900,
                easing: 'linear',
                origin: COVER_FLOOR,
            },
        ),
    hover: liftCover,
    parts: [COVER],
};
