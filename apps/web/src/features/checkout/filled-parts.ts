import { cleanPhone } from '@minomarkt/shared/phone';

import { CheckoutPart, type PartMarks } from './steps-done';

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
