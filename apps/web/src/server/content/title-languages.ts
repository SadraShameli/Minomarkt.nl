import 'server-only';

import type { Id } from '@minomarkt/shared/shapes/basics';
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

const OTHER_LANGUAGES = LOCALES.filter((locale) => locale !== DEFAULT_LOCALE);

const NameInLanguages = z
    .partialRecord(z.enum(Locale), z.string().nullable())
    .nullish()
    .transform((names) => names ?? {});
type NameInLanguages = z.infer<typeof NameInLanguages>;

const WithId = z.looseObject({ id: Key });
const PackagesPage = z.looseObject({
    title: z.union([
        z.string().transform((): NameInLanguages => ({})),
        NameInLanguages,
    ]),
});
const Languages = z.array(z.enum(Locale));

function languagesOf(names: NameInLanguages): Locale[] {
    return OTHER_LANGUAGES.filter((locale) => names[locale]?.trim());
}

export async function readTitleLanguages(
    collection: NamedCollection,
): Promise<(id: Id) => readonly Locale[]> {
    const field = NAME_FIELDS[collection];
    const kept = await readKept(
        `title languages of ${collection}`,
        [],
        async (payload) => {
            const { docs } = await payload.find({
                collection,
                depth: 0,
                draft: false,
                locale: 'all',
                pagination: false,
                select: { [field]: true },
                ...(collection === 'topics' ? {} : { where: PUBLISHED }),
            });
            return z
                .array(WithId)
                .parse(docs)
                .map((row) => ({
                    id: row.id,
                    languages: languagesOf(NameInLanguages.parse(row[field])),
                }));
        },
    );
    const known = new Map(
        z
            .array(z.object({ id: z.string(), languages: Languages }))
            .parse(kept)
            .map(({ id, languages }) => [id, languages]),
    );
    return (id) => known.get(id) ?? [];
}

export const readPackagesTitleLanguages = cache(
    async (): Promise<readonly Locale[]> =>
        Languages.parse(
            await readKept(
                'title languages of the packages page',
                [CacheName.Site],
                async (payload) => {
                    const { title } = PackagesPage.parse(
                        await payload.findGlobal({
                            depth: 0,
                            draft: false,
                            locale: 'all',
                            slug: 'packages-page',
                        }),
                    );
                    return title[DEFAULT_LOCALE]?.trim()
                        ? languagesOf(title)
                        : OTHER_LANGUAGES;
                },
            ),
        ),
);
