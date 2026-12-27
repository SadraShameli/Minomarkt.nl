import { PaymentType } from '@minomarkt/shared/shapes/measuring';
import { z } from 'zod';

export const OrderEventName = {
    OrderPlaced: 'order_placed',
    Purchase: 'purchase',
} as const;

export type OrderEventName =
    (typeof OrderEventName)[keyof typeof OrderEventName];

export const AdConsent = {
    Granted: 'GRANTED',
    Denied: 'DENIED',
} as const;

export type AdConsent = (typeof AdConsent)[keyof typeof AdConsent];

export const LONGEST_TEXT = 100;
export const SHOP_CURRENCY = 'EUR';
export const SHORTEST_ENGAGEMENT_MS = 1;

const text = z.string().min(1).max(LONGEST_TEXT);
const euros = z.number().nonnegative();

const Item = z.strictObject({
    item_id: text,
    item_name: text,
    price: euros,
    quantity: z.int().positive(),
});

export const OrderEvent = z.strictObject({
    event: z.enum(OrderEventName),
    actor_id: z.string().regex(/^\d+\.\d+$/),
    properties: z.strictObject({
        timestamp_micros: z.int().positive(),
        consent: z.strictObject({
            ad_user_data: z.enum(AdConsent),
            ad_personalization: z.enum(AdConsent),
        }),
        params: z.strictObject({
            transaction_id: text,
            currency: z.literal(SHOP_CURRENCY),
            value: euros,
            payment_type: z.enum(PaymentType).optional(),
            items: z.array(Item).min(1),
            engagement_time_msec: z.literal(SHORTEST_ENGAGEMENT_MS),
            session_id: z.string().regex(/^\d+$/).optional(),
        }),
    }),
});

export type OrderEvent = z.infer<typeof OrderEvent>;

export const GoogleFault = {
    Off: 'off',
    TryAgain: 'try_again',
    Wrong: 'wrong',
} as const;

export type GoogleFault = (typeof GoogleFault)[keyof typeof GoogleFault];

const FAULT_NAME = 'GoogleAnalyticsFault';

const ThrownFault = z.object({
    name: z.literal(FAULT_NAME),
    fault: z.enum(GoogleFault),
    status: z.number().optional(),
});

export type ThrownFault = z.infer<typeof ThrownFault>;

class GoogleAnalyticsFault extends Error {
    override readonly name = FAULT_NAME;

    constructor(
        readonly fault: GoogleFault,
        message: string,
        readonly status?: number,
    ) {
        super(message);
    }
}

export function throwFault(
    fault: GoogleFault,
    message: string,
    status?: number,
): never {
    throw new GoogleAnalyticsFault(fault, message, status);
}

export function readFault(error: unknown): ThrownFault | null {
    const thrown = ThrownFault.safeParse(error);
    return thrown.success ? thrown.data : null;
}
