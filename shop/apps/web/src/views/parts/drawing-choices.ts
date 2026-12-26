import type { Option } from 'payload';

import { DrawingName, DRAWINGS } from '~/components/drawings';

const FACT_DRAWINGS = [
    DrawingName.Grill,
    DrawingName.Butcher,
    DrawingName.Groceries,
    DrawingName.Parcel,
    DrawingName.Birthday,
    DrawingName.Gathering,
    DrawingName.Dinner,
] as const;

const PART_DRAWINGS = [
    ...FACT_DRAWINGS,
    DrawingName.Bag,
    DrawingName.Wheat,
    DrawingName.Cloche,
    DrawingName.Clock,
] as const;

export const OldIconPage = {
    Menu: 'menu',
    Order: 'order',
    Other: 'other',
} as const;

export type OldIconPage = (typeof OldIconPage)[keyof typeof OldIconPage];

type DrawingOfIcon = Readonly<Record<string, DrawingName>>;

const DRAWING_OF_OLD_ICON: DrawingOfIcon = {
    briefcase: DrawingName.Gathering,
    cart: DrawingName.Groceries,
    clock: DrawingName.Grill,
    leaf: DrawingName.Butcher,
    star: DrawingName.Birthday,
    truck: DrawingName.Parcel,
    user: DrawingName.Dinner,
};

const DRAWINGS_ON_PAGE: Readonly<Record<OldIconPage, DrawingOfIcon>> = {
    [OldIconPage.Menu]: {
        ...DRAWING_OF_OLD_ICON,
        info: DrawingName.Wheat,
        'map-pin': DrawingName.Bag,
        user: DrawingName.Cloche,
    },
    [OldIconPage.Order]: {
        ...DRAWING_OF_OLD_ICON,
        clock: DrawingName.Clock,
        info: DrawingName.Cloche,
    },
    [OldIconPage.Other]: DRAWING_OF_OLD_ICON,
};

function optionsOf(names: readonly DrawingName[]): Option[] {
    return names.map((name) => ({ label: DRAWINGS[name].label, value: name }));
}

export const FACT_DRAWING_OPTIONS = optionsOf(FACT_DRAWINGS);
export const PART_DRAWING_OPTIONS = optionsOf(PART_DRAWINGS);

export function drawingOfOldIcon(
    icon: string,
    page: OldIconPage,
): DrawingName | null {
    return DRAWINGS_ON_PAGE[page][icon] ?? null;
}
