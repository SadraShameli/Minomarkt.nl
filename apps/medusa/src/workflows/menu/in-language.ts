import type { MedusaContainer } from '@medusajs/framework/types';
import { applyTranslations } from '@medusajs/framework/utils';
import { DEFAULT_LOCALE, type Locale } from '@minomarkt/shared/values/locale';

import { readOwnAddresses } from './local-addresses';
import type {
    StoredCatalogue,
    StoredProduct,
    StoredSale,
} from './stored-catalogue';

type StoredRows = StoredSale &
    Partial<Pick<StoredCatalogue, 'categories' | 'packageDetails'>>;

const ONLY_DUTCH = {
    home_name: null,
    search_description: null,
    search_title: null,
} as const;

function withoutDutchPhotoText<Product extends StoredProduct>(
    product: Product,
): Product {
    return {
        ...product,
        images: product.images.map((image) => ({
            ...image,
            metadata: image.metadata && {
                ...image.metadata,
                alternativeText: '',
            },
        })),
    };
}

async function translated<Words extends Record<string, unknown>>(
    scope: MedusaContainer,
    language: Locale,
    words: Words,
): Promise<Words> {
    const copy = structuredClone(words);
    await applyTranslations({
        container: scope,
        localeCode: language,
        objects: [copy],
    });
    return copy;
}

export async function inLanguage<Row extends object>(
    scope: MedusaContainer,
    language: Locale,
    rows: readonly Row[],
): Promise<readonly Row[]> {
    if (language === DEFAULT_LOCALE || rows.length === 0) {
        return rows;
    }
    return (await translated(scope, language, { rows })).rows;
}

export async function storedInLanguage<Stored extends StoredRows>(
    scope: MedusaContainer,
    language: Locale,
    stored: Stored,
): Promise<Stored> {
    if (language === DEFAULT_LOCALE) {
        return stored;
    }
    const [ownAddresses, words] = await Promise.all([
        readOwnAddresses(scope, language),
        translated(scope, language, {
            categories: stored.categories ?? [],
            choices: stored.choices,
            details: stored.details,
            dishChoices: stored.dishChoices,
            dishes: stored.dishes,
            groups: stored.groups,
            packageDetails: stored.packageDetails ?? [],
            packages: stored.packages,
            terms: stored.terms,
        }),
    ]);
    return {
        ...stored,
        ...words,
        ownAddresses,
        dutchNames: new Map(
            [...stored.dishes, ...stored.packages, ...stored.groups].map(
                ({ id, title }) => [id, title],
            ),
        ),
        categories: words.categories.map((category) => ({
            ...category,
            metadata: { ...category.metadata, ...ONLY_DUTCH },
        })),
        dishes: words.dishes.map(withoutDutchPhotoText),
        packages: words.packages.map(withoutDutchPhotoText),
    };
}
