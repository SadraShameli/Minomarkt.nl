import * as z from 'zod';

import { OrderingForSite } from '../shapes/site-settings.ts';
import { DepositMode, PayMethod, VatDay, WayToPay } from '../values/order.ts';
import { isWithoutDoubles } from './fields.ts';

const { shape } = OrderingForSite;

export const OrderingSettings = z
    .object({
        enabled: shape.enabled.default(true),
        reopensAt: shape.reopensAt.default(null),
        waysToPay: shape.waysToPay
            .min(1)
            .refine(isWithoutDoubles)
            .default([WayToPay.Online, WayToPay.Cash]),
        payMethods: shape.payMethods
            .refine(isWithoutDoubles)
            .default([PayMethod.Ideal, PayMethod.CreditCard]),
        maxItems: shape.maxItems.default(100),
        maxPerDish: shape.maxPerDish.default(20),
        maxWeightKg: shape.maxWeightKg.default(50),
        depositMode: shape.depositMode.default(DepositMode.Off),
        vatDay: z.enum(VatDay).default(VatDay.OrderDay),
        lowStockAt: z.int().nonnegative().default(2),
        cartDays: shape.cartDays.default(2),
        cartDaysAccount: shape.cartDaysAccount.default(7),
        showPickupNote: shape.showPickupNote.default(false),
        showSavedAddresses: shape.showSavedAddresses.default(false),
        withdrawalEnabled: shape.withdrawalEnabled.default(false),
    })
    .refine(({ maxPerDish, maxItems }) => maxPerDish <= maxItems, {
        path: ['maxPerDish'],
        when: ({ issues }) => issues.length === 0,
    })
    .refine(({ cartDays, cartDaysAccount }) => cartDays <= cartDaysAccount, {
        path: ['cartDaysAccount'],
    })
    .refine(
        ({ waysToPay, payMethods }) =>
            !waysToPay.includes(WayToPay.Online) || payMethods.length > 0,
        { path: ['payMethods'] },
    );

export type OrderingSettings = z.infer<typeof OrderingSettings>;
