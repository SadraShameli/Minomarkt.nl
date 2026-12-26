import { Id, Moment } from '@minomarkt/shared/shapes/basics';
import { z } from 'zod';

export const AvailabilityKind = {
    Choice: 'choice',
    ChoiceOfDish: 'choice_of_dish',
    Dish: 'dish',
} as const;

export type AvailabilityKind =
    (typeof AvailabilityKind)[keyof typeof AvailabilityKind];

export const AvailabilityState = {
    Off: 'off',
    OffUntilTomorrow: 'off_until_tomorrow',
    On: 'on',
} as const;

export type AvailabilityState =
    (typeof AvailabilityState)[keyof typeof AvailabilityState];

export const AvailabilityItem = z.object({
    id: Id,
    kind: z.enum(AvailabilityKind),
    name: z.string(),
    place: z.string().nullable(),
    state: z.enum(AvailabilityState),
    stock: z.int().nullable(),
    offSince: Moment.nullable(),
    offUntil: Moment.nullable(),
    offBy: z.string().nullable(),
});

export type AvailabilityItem = z.infer<typeof AvailabilityItem>;

export const Availability = z.object({
    deliveryUrl: z.string(),
    found: z.array(AvailabilityItem),
    off: z.array(AvailabilityItem),
});

export type Availability = z.infer<typeof Availability>;

export const AvailabilityQuestion = z.object({
    id: Id.optional(),
    words: z.string().trim().max(100).optional(),
});

export type AvailabilityQuestion = z.infer<typeof AvailabilityQuestion>;

export interface Switch {
    readonly available: boolean | null;
    readonly off_until: Date | null;
}

export function stateOfSwitch({
    available,
    off_until,
}: Switch): AvailabilityState {
    if (available !== false) {
        return AvailabilityState.On;
    }
    return off_until === null
        ? AvailabilityState.Off
        : AvailabilityState.OffUntilTomorrow;
}
