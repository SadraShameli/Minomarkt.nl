import type { MedusaContainer } from '@medusajs/framework/types';
import { ContainerRegistrationKeys } from '@medusajs/framework/utils';

import { DISH_MODULE } from '~/modules/dish/index';

export type InventedWords = Readonly<
    Record<string, Readonly<Record<string, string>>>
>;

interface Question {
    readonly entity: string;
    readonly filters: {
        readonly locale_code: string;
        readonly reference_id: readonly string[];
    };
}

export function translatedScope(
    language: string,
    words: InventedWords,
    parts: Readonly<Record<string, unknown>> = {},
    rows: Readonly<Record<string, readonly object[]>> = {},
): MedusaContainer {
    const graph = async ({ entity, filters }: Question) => ({
        data:
            rows[entity] ??
            (entity === 'translations' && filters.locale_code === language
                ? filters.reference_id
                      .filter((id) => Object.hasOwn(words, id))
                      .map((id) => ({
                          reference_id: id,
                          translations: words[id],
                      }))
                : []),
    });
    const known: Readonly<Record<string, unknown>> = {
        [ContainerRegistrationKeys.QUERY]: { graph },
        [DISH_MODULE]: { listLocalAddresses: async () => [] },
        ...parts,
    };
    return {
        resolve: (name: string) => known[name],
    } as unknown as MedusaContainer;
}
