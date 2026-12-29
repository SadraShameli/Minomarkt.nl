export const OrderStepToTake = {
    Again: 'again',
    Follow: 'follow',
    Look: 'look',
    Pay: 'pay',
} as const;

export type OrderStepToTake =
    (typeof OrderStepToTake)[keyof typeof OrderStepToTake];
