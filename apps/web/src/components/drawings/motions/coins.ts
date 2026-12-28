import type { Movement } from './movement';
import { liftLayers, moveParts, partsOf, rise } from './parts';

const COINS = ['lower-coin', 'upper-coin'];

export const coins: Movement = {
    enter: (drawing, delay) =>
        COINS.flatMap((coin, order) =>
            moveParts(drawing, coin, rise(24), {
                delay: delay + 100 + order * 220,
                duration: 600,
            }),
        ),
    hover: (drawing) =>
        liftLayers(
            COINS.map((coin) => partsOf(drawing, coin)),
            18,
        ),
    parts: COINS,
};
