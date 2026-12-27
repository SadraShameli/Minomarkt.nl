import { cleanPhone } from '@minomarkt/shared/phone';

export const CheckoutPart = {
    Details: 'gegevens',
    Pickup: 'afhalen',
    Payment: 'betaling',
} as const;

export type CheckoutPart = (typeof CheckoutPart)[keyof typeof CheckoutPart];

export type PartMarks = Readonly<Record<CheckoutPart, boolean>>;

export const CHECKOUT_STEPS = [
    { name: 'steps.details', part: CheckoutPart.Details },
    { name: 'steps.pickup', part: CheckoutPart.Pickup },
    { name: 'payment', part: CheckoutPart.Payment },
] as const;

export const NO_PART: PartMarks = {
    [CheckoutPart.Details]: false,
    [CheckoutPart.Pickup]: false,
    [CheckoutPart.Payment]: false,
};

export interface FilledIn {
    readonly firstName: string;
    readonly hasTime: boolean;
    readonly isPickupConfirmed: boolean;
    readonly phone: string;
}

export function filledParts({
    firstName,
    hasTime,
    isPickupConfirmed,
    phone,
}: FilledIn): PartMarks {
    return {
        [CheckoutPart.Details]:
            firstName.trim() !== '' && cleanPhone(phone) !== null,
        [CheckoutPart.Pickup]: hasTime,
        [CheckoutPart.Payment]: isPickupConfirmed,
    };
}

export function partInView(
    reached: PartMarks,
    isAtPageEnd: boolean,
): CheckoutPart {
    return isAtPageEnd
        ? CheckoutPart.Payment
        : (CHECKOUT_STEPS.findLast(({ part }) => reached[part])?.part ??
              CheckoutPart.Details);
}

export function partsDone(filled: PartMarks, seen: PartMarks): PartMarks {
    return {
        [CheckoutPart.Details]:
            filled[CheckoutPart.Details] && seen[CheckoutPart.Details],
        [CheckoutPart.Pickup]:
            filled[CheckoutPart.Pickup] && seen[CheckoutPart.Pickup],
        [CheckoutPart.Payment]:
            filled[CheckoutPart.Payment] && seen[CheckoutPart.Payment],
    };
}
