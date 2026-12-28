import { CheckoutPart, type PartMarks } from './steps-done';

export interface FilledIn {
    readonly firstName: string;
    readonly hasPhone: boolean;
    readonly hasTime: boolean;
    readonly isPickupConfirmed: boolean;
}

export function filledParts({
    firstName,
    hasPhone,
    hasTime,
    isPickupConfirmed,
}: FilledIn): PartMarks {
    return {
        [CheckoutPart.Details]: firstName.trim() !== '' && hasPhone,
        [CheckoutPart.Pickup]: hasTime,
        [CheckoutPart.Payment]: isPickupConfirmed,
    };
}
