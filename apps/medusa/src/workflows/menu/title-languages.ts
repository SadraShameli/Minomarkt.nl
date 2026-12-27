import type { MedusaContainer } from '@medusajs/framework/types';
import { ContainerRegistrationKeys } from '@medusajs/framework/utils';
import {
    DEFAULT_LOCALE,
    type Locale,
    LOCALES,
} from '@minomarkt/shared/values/locale';
import { z } from 'zod';

const NAME_FIELDS = {
    product: 'title',
    product_category: 'name',
    product_tag: 'value',
} as const;

const Translation = z.object({
    locale_code: z.string(),
    reference: z.enum(['product', 'product_category', 'product_tag']),
    reference_id: z.string(),
    translations: z.record(z.string(), z.unknown()).nullable(),
});

export type TitleLanguages = ReadonlyMap<string, readonly Locale[]>;

const OTHER_LANGUAGES = LOCALES.filter((locale) => locale !== DEFAULT_LOCALE);

export async function readTitleLanguages(
    scope: MedusaContainer,
): Promise<TitleLanguages> {
    const { data } = await scope
        .resolve(ContainerRegistrationKeys.QUERY)
        .graph({
            entity: 'translations',
            fields: [
                'locale_code',
                'reference',
                'reference_id',
                'translations',
            ],
            filters: {
                locale_code: OTHER_LANGUAGES,
                reference: Object.keys(NAME_FIELDS),
            },
        });
    const named = z
        .array(Translation)
        .parse(data)
        .filter(({ reference, translations }) => {
            const name = translations?.[NAME_FIELDS[reference]];
            return typeof name === 'string' && name.trim() !== '';
        });
    const codes = Map.groupBy(named, ({ reference_id }) => reference_id);
    return new Map(
        [...codes].map(([id, rows]) => [
            id,
            OTHER_LANGUAGES.filter((locale) =>
                rows.some(({ locale_code }) => locale_code === locale),
            ),
        ]),
    );
}
