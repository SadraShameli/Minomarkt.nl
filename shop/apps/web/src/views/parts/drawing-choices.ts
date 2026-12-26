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
] as const;

const DRAWING_OF_OLD_ICON: Readonly<Record<string, DrawingName>> = {
    briefcase: DrawingName.Gathering,
    cart: DrawingName.Groceries,
    clock: DrawingName.Grill,
    leaf: DrawingName.Butcher,
    star: DrawingName.Birthday,
    truck: DrawingName.Parcel,
    user: DrawingName.Dinner,
};

const DRAWING_OF_OLD_ICON_ON_MENU: Readonly<Record<string, DrawingName>> = {
    ...DRAWING_OF_OLD_ICON,
    info: DrawingName.Wheat,
    'map-pin': DrawingName.Bag,
    user: DrawingName.Cloche,
};

function optionsOf(names: readonly DrawingName[]): Option[] {
    return names.map((name) => ({ label: DRAWINGS[name].label, value: name }));
}

export const FACT_DRAWING_OPTIONS = optionsOf(FACT_DRAWINGS);
export const PART_DRAWING_OPTIONS = optionsOf(PART_DRAWINGS);

export function drawingOfOldIcon(
    icon: string,
    isOnMenuPage: boolean,
): DrawingName | null {
    const drawings = isOnMenuPage
        ? DRAWING_OF_OLD_ICON_ON_MENU
        : DRAWING_OF_OLD_ICON;
    return drawings[icon] ?? null;
}
