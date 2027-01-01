import type { MedusaContainer } from '@medusajs/framework/types';
import { ContainerRegistrationKeys } from '@medusajs/framework/utils';
import { describe, expect, it } from 'vitest';

import { readTitleLanguages } from '~/workflows/menu/title-languages';

function named(reference_id: string, locale_code: string, name: unknown) {
    return { locale_code, name, reference_id };
}

const ROWS = [
    named('kapsalon', 'pl', 'Kapsalon'),
    named('kapsalon', 'en', 'Kapsalon'),
    named('fries', 'en', ' '),
    named('drinks', 'de', 'Getränke'),
    named('hot', 'tr', 'Acılı'),
    named('new', 'tr', null),
];

describe('the languages of a name', () => {
    it('are those with an own name, also when it is the same word', async () => {
        const scope = {
            resolve: (name: string) =>
                name === ContainerRegistrationKeys.PG_CONNECTION
                    ? { raw: async () => ({ rows: ROWS }) }
                    : null,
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
