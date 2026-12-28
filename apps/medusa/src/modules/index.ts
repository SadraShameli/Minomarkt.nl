import type { InputConfigModules } from '@medusajs/framework/types';
import { z } from 'zod';

const MovedOrder = z.object({ custom_display_id: z.string().optional() });

export const shopModules: InputConfigModules = [
    { resolve: './src/modules/choices' },
    { resolve: './src/modules/coupons' },
    { resolve: './src/modules/dish' },
    { resolve: './src/modules/documents' },
    { resolve: './src/modules/ledger' },
    { resolve: './src/modules/orders' },
    { resolve: './src/modules/packages' },
    { resolve: './src/modules/payments' },
    { resolve: './src/modules/people' },
    { resolve: './src/modules/pickup' },
    { resolve: './src/modules/points' },
    { resolve: './src/modules/printing' },
    { resolve: './src/modules/requests' },
    { resolve: './src/modules/reviews' },
    { resolve: './src/modules/staff' },
    { resolve: './src/modules/system' },
    { resolve: './src/modules/telegram' },
    {
        resolve: '@medusajs/medusa/order',
        options: {
            generateCustomDisplayId: async (order: unknown) =>
                MovedOrder.parse(order).custom_display_id,
        },
    },
    {
        resolve: '@medusajs/medusa/payment',
        options: { providers: [{ resolve: './src/modules/mollie' }] },
    },
    {
        resolve: '@medusajs/medusa/tax',
        options: { providers: [{ resolve: './src/modules/vat', id: 'vat' }] },
    },
    { resolve: '@medusajs/medusa/translation' },
];
