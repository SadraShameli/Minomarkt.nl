import 'server-only';

import type { Id } from '@minomarkt/shared/shapes/basics';
import { LocalAddresses } from '@minomarkt/shared/shapes/catalogue';
import {
    DEFAULT_LOCALE,
    Locale,
    LOCALES,
} from '@minomarkt/shared/values/locale';
import { cache } from 'react';
import * as z from 'zod';

import { CacheName } from '~/server/cache-names';

import { Key, PUBLISHED, readKept } from './read';

const NAME_FIELDS = {
    articles: 'title',
    pages: 'title',
    topics: 'name',
} as const;

type NamedCollection = keyof typeof NAME_FIELDS;

interface NameFacts {
    readonly addresses: LocalAddresses;
    readonly languages: readonly Locale[];
}

const NO_NAME: NameFacts = { addresses: {}, languages: [] };

const OTHER_LANGUAGES = LOCALES.filter((locale) => locale !== DEFAULT_LOCALE);

const NameInLanguages = z
    .partialRecord(z.enum(Locale), z.string().nullable())
    .nullish()
    .transform((names) => names ?? {});
type NameInLanguages = z.infer<typeof NameInLanguages>;

const AddressInLanguages = z
    .union([NameInLanguages, z.string().transform(() => ({}))])
    .transform((addresses): LocalAddresses =>
        Object.fromEntries(
            Object.entries(addresses).filter(([, address]) => address),
        ),
    );

const WithId = z.looseObject({ id: Key });
const FixedPage = z.looseObject({
    title: z.union([
        z.string().transform((): NameInLanguages => ({})),
        NameInLanguages,
    ]),
});
const Languages = z.array(z.enum(Locale));
const Kept = z.array(
    z.object({
        addresses: LocalAddresses,
        id: z.string(),
        languages: Languages,
    }),
);

function languagesOf(names: NameInLanguages): Locale[] {
    return OTHER_LANGUAGES.filter((locale) => names[locale]?.trim());
}

export async function readNameFacts(
    collection: NamedCollection,
): Promise<(id: Id) => NameFacts> {
    const field = NAME_FIELDS[collection];
    const kept = await readKept(
        `names of ${collection}`,
        [],
        async (payload) => {
            const { docs } = await payload.find({
                collection,
                depth: 0,
                draft: false,
                locale: 'all',
                pagination: false,
                select: { address: true, [field]: true },
                ...(collection !== 'topics' && { where: PUBLISHED }),
            });
            return z
                .array(WithId)
                .parse(docs)
                .map((row) => ({
                    addresses: AddressInLanguages.parse(row.address),
                    id: row.id,
                    languages: languagesOf(NameInLanguages.parse(row[field])),
                }));
        },
    );
    const known = new Map(
        Kept.parse(kept).map(({ id, ...facts }) => [id, facts]),
    );
    return (id) => known.get(id) ?? NO_NAME;
}

type FixedPageSlug = 'offers-page' | 'packages-page';

export const readFixedTitleLanguages = cache(
    async (slug: FixedPageSlug): Promise<readonly Locale[]> =>
        Languages.parse(
            await readKept(
                `title languages of the ${slug}`,
                [CacheName.Site],
                async (payload) => {
                    const { title } = FixedPage.parse(
                        await payload.findGlobal({
                            depth: 0,
                            draft: false,
                            locale: 'all',
                            slug,
                        }),
                    );
                    return title[DEFAULT_LOCALE]?.trim()
                        ? languagesOf(title)
                        : OTHER_LANGUAGES;
                },
            ),
        ),
);
