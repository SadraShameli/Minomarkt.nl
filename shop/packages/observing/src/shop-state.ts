import { z } from 'zod';

export const ShopPart = {
    Copies: 'copies',
    Database: 'database',
    Disk: 'disk',
    Jobs: 'jobs',
    Memory: 'memory',
    Menu: 'menu',
    Messages: 'messages',
    Mollie: 'mollie',
    OrdersTold: 'orders_told',
    Price: 'price',
    Prints: 'prints',
    Redis: 'redis',
    Worker: 'worker',
} as const;

export type ShopPart = (typeof ShopPart)[keyof typeof ShopPart];

export const ShopState = z.record(z.enum(ShopPart), z.boolean());

export type ShopState = z.infer<typeof ShopState>;
