import * as z from 'zod';

import { Id } from './basics.ts';

const count = z.int().nonnegative();

export const FoundKind = { Dish: 'dish', Package: 'package' } as const;
export type FoundKind = (typeof FoundKind)[keyof typeof FoundKind];

export const SearchQuestion = z.object({
    word: z.string().trim().min(1).max(100),
    kind: z.enum(FoundKind).nullable().default(null),
});
export type SearchQuestion = z.infer<typeof SearchQuestion>;

export const SearchFound = z.object({
    dishIds: z.array(Id),
    packageIds: z.array(Id),
});
export type SearchFound = z.infer<typeof SearchFound>;

export const SearchWordInput = z.object({
    word: z.string().trim().min(1).max(100),
    results: count,
});
export type SearchWordInput = z.infer<typeof SearchWordInput>;

export const ListGroup = {
    Dishes: 'products',
    Packages: 'bundles',
    Articles: 'articles',
    Pages: 'pages',
} as const;
export type ListGroup = (typeof ListGroup)[keyof typeof ListGroup];

export const GROUP_TITLES: Readonly<Record<ListGroup, string>> = {
    [ListGroup.Dishes]: 'Gerechten',
    [ListGroup.Packages]: 'Pakketten',
    [ListGroup.Articles]: 'Kennisbank',
    [ListGroup.Pages]: 'Pagina’s',
};

export const SearchPage = z.object({
    id: Id,
    group: z.enum([ListGroup.Articles, ListGroup.Pages]),
    title: z.string().min(1),
    summary: z.string(),
    text: z.string(),
    topics: z.array(z.string()),
    address: z.string().startsWith('/'),
    image: z.string().nullable(),
});
export type SearchPage = z.infer<typeof SearchPage>;
