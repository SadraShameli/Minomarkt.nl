import { LimitName } from '@minomarkt/shared/limits';
import { ProblemCode } from '@minomarkt/shared/problems';
import type { OrderAgain } from '@minomarkt/shared/shapes/order';
import { describe, expect, it } from 'vitest';

import {
    againMessages,
    refusedMessages,
} from '~/features/order-again/result-messages';

const KAPSALON = {
    googleId: '1',
    name: 'Kapsalon',
    priceCents: 900,
    quantity: 2,
};
const AYRAN = { ...KAPSALON, googleId: '2', name: 'Ayran', quantity: 1 };
const NOTHING: OrderAgain = { added: [], separated: [], skipped: [] };

const GONE = {
    address: null,
    name: 'Lahmacun',
    problem: {
        code: ProblemCode.DishGone,
        values: { dish: { id: 'prod_1', name: 'Lahmacun' } },
    },
} as const;
const CHOICE_GONE = {
    address: 'kapsalon',
    name: 'Kapsalon',
    problem: {
        code: ProblemCode.ChoiceRequired,
        values: {
            dish: { id: 'prod_2', name: 'Kapsalon' },
            group: { id: 'group_1', name: 'Vlees' },
        },
    },
} as const;
const PACKAGE = {
    address: 'feestpakket',
    name: 'Feestpakket',
    problem: { code: ProblemCode.PackageGone, values: {} },
} as const;

describe('what came of ordering again', () => {
    it('counts the pieces that were added', () => {
        expect(againMessages({ ...NOTHING, added: [KAPSALON, AYRAN] })).toEqual(
            [{ kind: 'success', text: '3 producten opnieuw toegevoegd.' }],
        );
        expect(againMessages({ ...NOTHING, added: [AYRAN] })).toEqual([
            { kind: 'success', text: '1 product opnieuw toegevoegd.' },
        ]);
    });

    it('names what is not available', () => {
        const [message] = againMessages({
            ...NOTHING,
            added: [AYRAN],
            skipped: [GONE, GONE],
        });
        expect(message).toEqual({
            kind: 'info',
            text: 'Sommige producten zijn niet beschikbaar en zijn overgeslagen: Lahmacun',
        });
    });

    it('gives the reason and a link to the dish', () => {
        const [message] = againMessages({
            ...NOTHING,
            added: [AYRAN],
            skipped: [CHOICE_GONE],
        });
        expect(message).toEqual({
            kind: 'info',
            link: { address: '/product/kapsalon/', text: 'Bekijk Kapsalon' },
            text: 'Kapsalon is niet toegevoegd. Maak nog een keuze bij Vlees.',
        });
    });

    it.each([
        ['feestpakket', '/pakketten/feestpakket/', 'Bekijk het pakket'],
        [null, '/pakketten/', 'Bekijk alle pakketten'],
    ])('links the package at %s', (address, target, text) => {
        const [message] = againMessages({
            ...NOTHING,
            added: [KAPSALON],
            separated: [{ ...PACKAGE, address }],
        });
        expect(message).toEqual({
            kind: 'info',
            link: { address: target, text },
            text: 'Feestpakket kan niet als pakket worden toegevoegd. Dit pakket is niet meer beschikbaar. De producten uit Feestpakket staan los in je winkelmandje, zonder pakketkorting.',
        });
    });

    it('says that nothing is left', () => {
        expect(againMessages({ ...NOTHING, skipped: [GONE] }).at(-1)).toEqual({
            kind: 'error',
            text: 'Geen producten uit deze bestelling konden opnieuw worden toegevoegd.',
        });
    });
});

describe('an order that cannot be ordered again', () => {
    it.each([
        [
            { code: ProblemCode.NotFound, values: {} },
            'Bestelling kon niet opnieuw worden geplaatst.',
        ],
        [
            {
                code: ProblemCode.TooManyAttempts,
                values: { limit: LimitName.Reorder, waitSeconds: 60 },
            },
            'Bestelling kon niet opnieuw worden geplaatst.',
        ],
        [
            { code: ProblemCode.OrderingOff, values: { reopensAt: null } },
            'Online bestellen staat op dit moment uit.',
        ],
    ] as const)('explains %o', (problem, text) => {
        expect(refusedMessages(problem)).toEqual([{ kind: 'error', text }]);
    });

    it('opens the cart silently after a second press', () => {
        expect(
            refusedMessages({
                code: ProblemCode.TooManyAttempts,
                values: { limit: LimitName.ReorderClick, waitSeconds: 9 },
            }),
        ).toEqual([]);
    });
});
