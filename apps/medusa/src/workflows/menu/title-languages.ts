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

const NAMED = `
    select "reference_id", "locale_code",
        "translations" -> (?::jsonb ->> "reference") as "name"
    from "translation"
    where "deleted_at" is null
        and "locale_code" = any(?) and "reference" = any(?)
    order by "id"`;

const Names = z.object({
    rows: z.array(
        z.object({
            locale_code: z.string(),
            name: z.unknown(),
            reference_id: z.string(),
        }),
    ),
});

export type TitleLanguages = ReadonlyMap<string, readonly Locale[]>;

const OTHER_LANGUAGES = LOCALES.filter((locale) => locale !== DEFAULT_LOCALE);

export async function readTitleLanguages(
    scope: MedusaContainer,
): Promise<TitleLanguages> {
    const { rows } = Names.parse(
        await scope
            .resolve(ContainerRegistrationKeys.PG_CONNECTION)
            .raw(NAMED, [
                JSON.stringify(NAME_FIELDS),
                [...OTHER_LANGUAGES],
                Object.keys(NAME_FIELDS),
            ]),
    );
    const named = rows.filter(
        ({ name }) => typeof name === 'string' && name.trim() !== '',
    );
    const codes = Map.groupBy(named, ({ reference_id }) => reference_id);
    return new Map(
        [...codes].map(([id, names]) => [
            id,
            OTHER_LANGUAGES.filter((locale) =>
                names.some(({ locale_code }) => locale_code === locale),
            ),
        ]),
    );
}
