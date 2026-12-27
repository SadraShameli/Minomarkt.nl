import { z } from 'zod';

export const PageName = {
    Home: 'home',
    Order: 'order',
    Menu: 'menu',
    Dish: 'dish',
    Cart: 'cart',
} as const;

export type PageName = (typeof PageName)[keyof typeof PageName];

export const Visit = {
    First: 'first',
    Repeated: 'repeated',
} as const;

export type Visit = (typeof Visit)[keyof typeof Visit];

const amount = z.number().nonnegative();

export const Reading = z.object({
    bytes: amount,
    firstByteMs: amount,
    largestPaintMs: amount.positive(),
    movedLayout: amount,
    pressMs: amount,
});

export type Reading = z.infer<typeof Reading>;

export type Measure = keyof Reading;

export const PageReadings = z.object({
    address: z.string().startsWith('/'),
    page: z.enum(PageName),
    readings: z.array(Reading).length(5),
    visit: z.enum(Visit),
});

export type PageReadings = z.infer<typeof PageReadings>;

export const Session = z.object({
    browser: z.string(),
    computerMs: amount.positive(),
    pages: z
        .array(PageReadings)
        .length(Object.keys(PageName).length * Object.keys(Visit).length),
    takenAt: z.iso.datetime(),
});

export type Session = z.infer<typeof Session>;
