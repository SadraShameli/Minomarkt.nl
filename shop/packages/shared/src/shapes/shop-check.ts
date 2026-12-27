import * as z from 'zod';

export const ShopPart = {
    Copies: 'copies',
    Database: 'database',
    Disk: 'disk',
    Jobs: 'jobs',
    Memory: 'memory',
    Menu: 'menu',
    Messages: 'messages',
    Mollie: 'mollie',
    Orders: 'orders',
    Price: 'price',
    Prints: 'prints',
    Redis: 'redis',
    Worker: 'worker',
} as const;

export type ShopPart = (typeof ShopPart)[keyof typeof ShopPart];

export const AskedParts = z
    .string()
    .transform((names) => names.split(','))
    .pipe(z.array(z.enum(ShopPart)).min(1))
    .default(() => Object.values(ShopPart));

export const PartCheck = {
    Good: 'good',
    NotGood: 'not good',
} as const;

export type PartCheck = (typeof PartCheck)[keyof typeof PartCheck];

export const ShopCheck = z.object({
    shop: z.enum(PartCheck),
    parts: z.partialRecord(z.enum(ShopPart), z.enum(PartCheck)),
});

export type ShopCheck = z.infer<typeof ShopCheck>;
