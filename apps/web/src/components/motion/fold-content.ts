import { playParts } from './effects';
import { FOLD_PART_MARK } from './fold-part';
import { hasReducedMotion } from './reduced';

const MOVES = [
    {
        from: 'translateY(16px)',
        parts: `[${FOLD_PART_MARK}]:not(:has(tr))`,
        step: 60,
        time: 750,
        wait: 60,
    },
    {
        from: 'translateX(calc(-22px * var(--forward)))',
        parts: `[${FOLD_PART_MARK}] tr`,
        step: 75,
        time: 600,
        wait: 100,
    },
] as const;

export function enterFoldContent(fold: Element): void {
    if (hasReducedMotion()) {
        return;
    }
    for (const move of MOVES) {
        playParts([...fold.querySelectorAll(move.parts)], 0, move);
    }
}
