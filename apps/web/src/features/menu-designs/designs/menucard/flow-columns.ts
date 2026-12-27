import type { MenuItem } from '~/features/menu-designs/menu/menu-item';
import type { Section } from '~/features/menu-designs/menu/sections';

const TITLE_ROWS = 1.6;
const TEXT_ROWS = 0.85;
const LETTERS_IN_ROW = 58;
const LEAST_ON_EACH_SIDE = 2;

export interface CardSection extends Section {
    readonly isContinued?: boolean;
}

type Columns = readonly [readonly CardSection[], readonly CardSection[]];

function rowsOfItem({ description }: MenuItem): number {
    return 1 + Math.ceil(description.length / LETTERS_IN_ROW) * TEXT_ROWS;
}

function rowsOf({ items }: CardSection): number {
    return items.reduce((total, item) => total + rowsOfItem(item), TITLE_ROWS);
}

function countUntil(
    half: number,
    used: number,
    items: readonly MenuItem[],
): number {
    let filled = used + TITLE_ROWS;
    const place = items.findIndex((item) => {
        const next = filled + rowsOfItem(item);
        if (next - half > half - filled) {
            return true;
        }
        filled = next;
        return false;
    });
    return place === -1 ? items.length : place;
}

export function flowColumns(sections: readonly CardSection[]): Columns {
    const half =
        sections.reduce((total, section) => total + rowsOf(section), 0) / 2;
    let used = 0;
    const place = sections.findIndex((section) => {
        const rows = rowsOf(section);
        if (used + rows <= half) {
            used += rows;
            return false;
        }
        return true;
    });
    const divided = sections[place];
    if (!divided) {
        return [sections, []];
    }

    const { items } = divided;
    const taken = countUntil(half, used, items);
    if (taken < LEAST_ON_EACH_SIDE) {
        return [sections.slice(0, place), sections.slice(place)];
    }
    if (items.length - taken < LEAST_ON_EACH_SIDE) {
        return [sections.slice(0, place + 1), sections.slice(place + 1)];
    }
    return [
        [
            ...sections.slice(0, place),
            { ...divided, items: items.slice(0, taken) },
        ],
        [
            { ...divided, isContinued: true, items: items.slice(taken) },
            ...sections.slice(place + 1),
        ],
    ];
}
