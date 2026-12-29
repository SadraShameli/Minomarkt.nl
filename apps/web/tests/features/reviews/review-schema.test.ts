import { DetailFault, ProblemCode } from '@minomarkt/shared/problems';
import { translatorIn } from '@minomarkt/web/tests/translator-in';
import { describe, expect, it } from 'vitest';

import {
    CustomerEntry,
    fieldTextsOf,
    GuestEntry,
    missingDetailOf,
    SignedInReview,
    textOfIssue,
    textOfProblem,
} from '~/features/reviews/review-schema';

const TEXTS = {
    fault: translatorIn('nl', 'faults')('general'),
    invalidEmail: translatorIn('nl', 'common')('invalidEmail'),
    notVerified: 'niet gecontroleerd',
    otherCustomer: translatorIn('nl', 'problems.account')('otherCustomer'),
    t: translatorIn('nl', 'dish.reviews'),
};

const ENTRY = {
    email: 'gast@example.test',
    name: 'Verzonnen Gast',
    stars: 4,
    text: 'Lekker en warm.',
};

function textsFor(changed: object): Record<string, string> {
    const entry = GuestEntry.safeParse(
        { ...ENTRY, ...changed },
        { error: (issue) => textOfIssue(issue, TEXTS) },
    );
    return Object.fromEntries(
        (entry.error?.issues ?? []).map(({ message, path }) => [
            String(path[0]),
            message,
        ]),
    );
}

describe('what a guest fills in', () => {
    it('is right with every field', () => {
        expect(textsFor({})).toEqual({});
    });

    it.each([
        ['stars', undefined, 'Kies een aantal sterren.'],
        ['stars', 0, 'Kies een aantal sterren.'],
        ['stars', 6, 'Kies een aantal sterren.'],
        ['text', '  ', 'Vul je beoordeling in.'],
        ['text', 'a'.repeat(2001), 'Gebruik maximaal 2000 tekens.'],
        ['name', '', 'Vul je naam in.'],
        ['name', 'a'.repeat(246), 'Gebruik maximaal 245 tekens.'],
        ['email', '', 'Vul je e-mailadres in.'],
        ['email', 'gast', 'Vul een geldig e-mailadres in.'],
        [
            'email',
            `${'a'.repeat(100)}@example.test`,
            'Gebruik maximaal 100 tekens.',
        ],
    ])('says what is wrong with %s: %j', (field, value, text) => {
        expect(textsFor({ [field]: value })).toEqual({ [field]: text });
    });

    it('names every wrong field at once', () => {
        expect(
            Object.keys(
                textsFor({ email: '', name: '', stars: undefined, text: '' }),
            ).toSorted(),
        ).toEqual(['email', 'name', 'stars', 'text']);
    });
});

describe('a signed-in customer', () => {
    it('needs no name or address', () => {
        const { stars, text } = ENTRY;
        expect(CustomerEntry.parse({ ...ENTRY, email: '', name: '' })).toEqual({
            stars,
            text,
        });
        expect(
            SignedInReview.safeParse({ dishId: 'dish', stars, text }).success,
        ).toBe(true);
    });

    it('keeps the name when the shop asked for it', () => {
        expect(
            SignedInReview.parse({ ...ENTRY, dishId: 'dish' }),
        ).toMatchObject({ email: ENTRY.email, name: ENTRY.name });
    });
});

describe('a refusal of the shop', () => {
    it('becomes a text per known field', () => {
        expect(
            fieldTextsOf(
                [
                    { fault: DetailFault.Required, field: 'name' },
                    { fault: DetailFault.Invalid, field: 'email' },
                    { fault: DetailFault.Required, field: 'dishId' },
                ],
                TEXTS,
            ),
        ).toEqual([
            { field: 'name', text: 'Vul je naam in.' },
            { field: 'email', text: 'Vul een geldig e-mailadres in.' },
        ]);
    });

    it('gives the general sentence for a field nobody can fill in', () => {
        const issue = { code: 'invalid_type', path: ['dishId'] };
        expect(missingDetailOf(issue)).toEqual({
            fault: DetailFault.Required,
            field: 'dishId',
        });
        expect(textOfIssue(issue, TEXTS)).toBe(TEXTS.fault);
    });

    it('explains too many reviews and nothing else', () => {
        expect(
            textOfProblem({ code: ProblemCode.TooManyAttempts }, TEXTS),
        ).toBe(
            'Je hebt vandaag al een paar beoordelingen geplaatst. Probeer het morgen opnieuw.',
        );
        expect(textOfProblem({ code: ProblemCode.NotFound }, TEXTS)).toBe(
            TEXTS.fault,
        );
    });
});
