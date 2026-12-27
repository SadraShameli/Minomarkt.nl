import { LimitName } from '@minomarkt/shared/limits';
import { ProblemCode } from '@minomarkt/shared/problems';
import type { OrderAgain } from '@minomarkt/shared/shapes/order';
import { Locale, LOCALES } from '@minomarkt/shared/values/locale';
import { shopWordsIn } from '@minomarkt/web/tests/shop-words-in';
import { translatorIn } from '@minomarkt/web/tests/translator-in';
import { describe, expect, it } from 'vitest';

import { readPassed, writePassed } from '~/components/messages/passed-message';
import {
    againMessages as messagesIn,
    refusedMessages,
} from '~/features/order-again/result-messages';

const AGAIN = translatorIn(Locale.Dutch, 'cart.again');
const DUTCH = shopWordsIn(Locale.Dutch);

function againMessages(again: OrderAgain) {
    return messagesIn(again, AGAIN, DUTCH, new Map());
}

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
            link: { address: '/gerecht/kapsalon/', text: 'Bekijk Kapsalon' },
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

    it('links the dish by its word in the language', () => {
        const [message] = messagesIn(
            { ...NOTHING, skipped: [CHOICE_GONE] },
            AGAIN,
            DUTCH,
            new Map([['/gerecht/kapsalon/', '/gerecht/doner-frytki/']]),
        );
        expect(message?.link?.address).toBe('/gerecht/doner-frytki/');
    });

    it('says that nothing is left', () => {
        expect(againMessages({ ...NOTHING, skipped: [GONE] }).at(-1)).toEqual({
            kind: 'error',
            text: 'Geen producten uit deze bestelling konden opnieuw worden toegevoegd.',
        });
    });
});

it.each(LOCALES)('fits in the cookie that brings it, in %s', (locale) => {
    const messages = messagesIn(
        {
            added: [AYRAN],
            separated: [PACKAGE],
            skipped: [CHOICE_GONE, GONE],
        },
        translatorIn(locale, 'cart.again'),
        shopWordsIn(locale),
        new Map(),
    );
    expect(readPassed(writePassed(messages))).toEqual(messages);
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
        expect(refusedMessages(problem, AGAIN, DUTCH)).toEqual([
            { kind: 'error', text },
        ]);
    });
});
