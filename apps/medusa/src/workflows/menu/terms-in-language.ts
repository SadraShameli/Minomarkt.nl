import type { MedusaContainer } from '@medusajs/framework/types';
import type { Term } from '@minomarkt/shared/shapes/choices';
import type { Locale } from '@minomarkt/shared/values/locale';

import { inLanguage } from './in-language';

export async function termsInLanguage(
    scope: MedusaContainer,
    language: Locale,
    terms: readonly Term[],
): Promise<Term[]> {
    const rows = await inLanguage(
        scope,
        language,
        terms.map(({ id, name, text }) => ({ description: text, id, name })),
    );
    return terms.map((term, place) => {
        const { description, name } = rows[place] ?? {
            description: term.text,
            name: term.name,
        };
        return { ...term, name, text: description };
    });
}
