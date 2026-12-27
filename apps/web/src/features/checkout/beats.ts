import { beatsOf, EntranceEffect } from '~/components/motion/effects';

import { CheckoutPart } from './steps-done';

const [
    TITLE_BEAT,
    TEXT_BEAT,
    DETAILS_BEAT = 0,
    SUMMARY_BEAT,
    PICKUP_BEAT = 0,
    PAYMENT_BEAT = 0,
] = beatsOf([
    EntranceEffect.Title,
    EntranceEffect.Rise,
    EntranceEffect.Card,
    EntranceEffect.Card,
    EntranceEffect.Card,
    EntranceEffect.Card,
]);

export { SUMMARY_BEAT, TEXT_BEAT, TITLE_BEAT };

export const PART_BEATS: Readonly<Record<CheckoutPart, number>> = {
    [CheckoutPart.Details]: DETAILS_BEAT,
    [CheckoutPart.Pickup]: PICKUP_BEAT,
    [CheckoutPart.Payment]: PAYMENT_BEAT,
};
