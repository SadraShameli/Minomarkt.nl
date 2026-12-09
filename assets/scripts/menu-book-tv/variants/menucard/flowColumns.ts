import type { MenuItem } from '~/scripts/menu-book-tv/menu';

import type { CardSection } from './CardSection';

const TITLE_UNITS = 1.6;
const META_LINE_UNITS = 0.85;
const META_LINE_CHARACTERS = 58;
const MIN_SPLIT_ITEMS = 2;

function itemUnits(item: MenuItem): number {
    return (
        1 +
        Math.ceil(item.description.length / META_LINE_CHARACTERS) *
            META_LINE_UNITS
    );
}

function sectionUnits(section: CardSection): number {
    return section.items.reduce(
        (total, item) => total + itemUnits(item),
        TITLE_UNITS,
    );
}

export function flowColumns(
    sections: readonly CardSection[],
): [CardSection[], CardSection[]] {
    const half =
        sections.reduce((total, section) => total + sectionUnits(section), 0) /
        2;
    const leading: CardSection[] = [];
    let used = 0;

    for (const [index, section] of sections.entries()) {
        const units = sectionUnits(section);
        if (used + units <= half) {
            leading.push(section);
            used += units;
            continue;
        }

        let taken = 0;
        let filled = used + TITLE_UNITS;
        for (const item of section.items) {
            const next = filled + itemUnits(item);
            if (next - half > half - filled) {
                break;
            }
            filled = next;
            taken++;
        }

        const rest = section.items.length - taken;
        if (taken < MIN_SPLIT_ITEMS) {
            return [leading, sections.slice(index)];
        }
        if (rest < MIN_SPLIT_ITEMS) {
            return [[...leading, section], sections.slice(index + 1)];
        }
        return [
            [...leading, { ...section, items: section.items.slice(0, taken) }],
            [
                {
                    ...section,
                    items: section.items.slice(taken),
                    continued: true,
                },
                ...sections.slice(index + 1),
            ],
        ];
    }

    return [leading, []];
}
