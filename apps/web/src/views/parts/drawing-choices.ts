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

function optionsOf(names: readonly DrawingName[]): Option[] {
    return names.map((name) => ({ label: DRAWINGS[name].label, value: name }));
}

export const FACT_DRAWING_OPTIONS = optionsOf(FACT_DRAWINGS);
export const PART_DRAWING_OPTIONS = optionsOf(PART_DRAWINGS);
