import type { Movement } from './movement';
import { lift, moveParts } from './parts';

const GOODS = ['bottle', 'box', 'bread'];

export const groceries: Movement = {
    hover: (drawing) =>
        GOODS.flatMap((good, order) =>
            moveParts(drawing, good, lift(0, -14), {
                delay: order * 130,
                duration: 850,
                easing: 'linear',
            }),
        ),
    parts: GOODS,
};
