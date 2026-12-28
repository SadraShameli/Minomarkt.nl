import type { MedusaContainer } from '@medusajs/framework/types';
import { ContainerRegistrationKeys } from '@medusajs/framework/utils';
import { describe, expect, it, vi } from 'vitest';

import { readTitleLanguages } from '~/workflows/menu/title-languages';

function words(
    reference: string,
    reference_id: string,
    locale_code: string,
    translations: Readonly<Record<string, string>> | null,
) {
    return { locale_code, reference, reference_id, translations };
}

const ROWS = [
    words('product', 'kapsalon', 'pl', { title: 'Kapsalon' }),
    words('product', 'kapsalon', 'en', { title: 'Kapsalon' }),
    words('product', 'fries', 'en', {
        description: 'From potatoes',
        title: ' ',
    }),
    words('product_category', 'drinks', 'de', { name: 'Getränke' }),
    words('product_tag', 'hot', 'tr', { value: 'Acılı' }),
    words('product_tag', 'new', 'tr', null),
];

describe('the languages of a name', () => {
    it('are those with an own name, also when it is the same word', async () => {
        const graph = vi.fn(() => Promise.resolve({ data: ROWS }));
        const scope = {
            resolve: (name: string) =>
                name === ContainerRegistrationKeys.QUERY ? { graph } : null,
        } as unknown as MedusaContainer;
        expect(await readTitleLanguages(scope)).toEqual(
            new Map([
                ['kapsalon', ['en', 'pl']],
                ['drinks', ['de']],
                ['hot', ['tr']],
            ]),
        );
    });
});
