import { EntranceEffect, playEntrance } from './effects';
import { Stage } from './stage';
import { play } from './timing';

const FIRST_PART = 60;
const PART_STEP = 60;
const LAST_PART = 8;
const TABLE_DELAY = 100;

export function enterFoldContent(parts: readonly Element[]): void {
    parts
        .flatMap((part) =>
            part.querySelector('table') ? [...part.children] : [part],
        )
        .forEach((part, order) => {
            if (part instanceof HTMLTableElement) {
                const stage = new Stage();
                playEntrance(part, EntranceEffect.Table, TABLE_DELAY, stage);
                void stage.settled();

                return;
            }

            play(part, [{ opacity: 0, transform: 'translateY(16px)' }], {
                delay: FIRST_PART + Math.min(order, LAST_PART) * PART_STEP,
                duration: 750,
            });
        });
}
