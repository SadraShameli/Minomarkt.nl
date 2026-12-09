import type { CategorySection } from './CategorySection';

const TITLE_UNITS = 1.6;
const DESCRIBED_UNITS = 0.8;
const PHOTO_UNITS = 6;

function units(section: CategorySection): number {
    return (
        TITLE_UNITS +
        section.items.reduce(
            (total, item) =>
                total + 1 + (item.description === '' ? 0 : DESCRIBED_UNITS),
            0,
        )
    );
}

export function balanceColumns(
    sections: readonly CategorySection[],
    withPhoto: boolean,
): CategorySection[][] {
    const weights = sections.map((section) => units(section));
    const total = weights.reduce((sum, weight) => sum + weight, 0);
    let best = sections.length;
    let bestHeight = Infinity;
    let leading = 0;
    for (let split = 0; split <= sections.length; split++) {
        const trailing = total - leading + (withPhoto ? PHOTO_UNITS : 0);
        const height = Math.max(leading, trailing);
        if (height < bestHeight) {
            best = split;
            bestHeight = height;
        }
        leading += weights[split] ?? 0;
    }
    return [sections.slice(0, best), sections.slice(best)];
}
