import { play } from '~/components/motion/effects';
import { FOLD_PART_MARK } from '~/components/motion/fold-part';
import { hasReducedMotion } from '~/components/motion/reduced';

const FIRST_PART = 60;
const PART_STEP = 60;
const LAST_PART = 8;
const PART_TIME = 750;
const TABLE_WAIT = 100;
const ROW_STEP = 75;
const LAST_ROW = 12;
const ROW_TIME = 600;

export function enterFoldContent(fold: Element): void {
    if (hasReducedMotion()) {
        return;
    }
    for (const [order, part] of [
        ...fold.querySelectorAll(`[${FOLD_PART_MARK}]`),
    ].entries()) {
        const rows = [...part.querySelectorAll('tr')];
        if (rows.length === 0) {
            play(part, [{ opacity: 0, transform: 'translateY(16px)' }, {}], {
                delay: FIRST_PART + Math.min(order, LAST_PART) * PART_STEP,
                duration: PART_TIME,
            });
        }
        for (const [place, row] of rows.entries()) {
            play(row, [{ opacity: 0, transform: 'translateX(-22px)' }, {}], {
                delay: TABLE_WAIT + Math.min(place, LAST_ROW) * ROW_STEP,
                duration: ROW_TIME,
            });
        }
    }
}
