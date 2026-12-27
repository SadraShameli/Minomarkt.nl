import type { Movement } from './movement';
import { hop, moveParts, riseWhole } from './parts';

const HANDLE = 'handle';

export const takeaway: Movement = {
    enter: (drawing, delay) => riseWhole(drawing, delay, -6),
    hover: (drawing) => [
        ...hop(drawing),
        ...moveParts(
            drawing,
            HANDLE,
            [
                { transform: 'none' },
                { offset: 0.35, transform: 'scaleY(-0.55)' },
                { offset: 0.7, transform: 'scaleY(1.15)' },
                { transform: 'none' },
            ],
            { duration: 850, origin: '50% 0%' },
        ),
    ],
    parts: [HANDLE],
};
