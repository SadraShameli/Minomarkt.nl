import { ProblemCode } from '@minomarkt/shared/problems';
import { ShopProblem } from '@minomarkt/shared/shapes/problem';
import { Locale, LOCALES } from '@minomarkt/shared/values/locale';
import { shopWordsIn } from '@minomarkt/web/tests/shop-words-in';
import { describe, expect, it } from 'vitest';

import { checkoutProblemTexts } from '~/components/problem-text/checkout';

const DUTCH = shopWordsIn(Locale.Dutch);

const time = { day: '2027-01-09', end: '18:15', start: '18:00' };
const dish = { id: 'prod_1', name: 'Feestschotel' };

const NOT_AVAILABLE =
    'Dit afhaalmoment is niet beschikbaar. Kies een ander tijdstip.';
const PHONE = 'Vul een geldig telefoonnummer in.';
const EMAIL = 'Vul een geldig e-mailadres in.';

const TEXTS: readonly [ShopProblem, object][] = [
    [
        { code: 'ordering_off', values: { reopensAt: null } },
        {
            place: 'message',
            text: 'Online bestellen staat op dit moment uit.',
        },
    ],
    [
        {
            code: 'total_changed',
            values: { changes: [], newCents: 2600, oldCents: 2500 },
        },
        { place: 'window', text: 'Je bestelling is gewijzigd' },
    ],
    [
        { code: 'cart_empty', values: {} },
        { place: 'page', text: 'Je winkelmandje is leeg' },
    ],
    [
        {
            code: 'cart_already_ordered',
            values: {
                address: '/afrekenen/bestelling-ontvangen/1042/?code=test',
            },
        },
        { place: 'page', text: 'Je hebt deze bestelling al geplaatst.' },
    ],
    [
        {
            code: 'details_missing',
            values: { fields: [{ fault: 'required', field: 'firstName' }] },
        },
        {
            field: 'firstName',
            place: 'field',
            text: 'Voornaam is een verplicht veld.',
        },
    ],
    [
        { code: 'invalid_phone', values: {} },
        { field: 'phone', place: 'field', text: PHONE },
    ],
    [
        { code: 'invalid_email', values: {} },
        { field: 'email', place: 'field', text: EMAIL },
    ],
    [
        { code: 'pickup_not_confirmed', values: {} },
        {
            field: 'pickupConfirmed',
            place: 'field',
            text: 'Bevestig dat je begrijpt dat dit een afhaalbestelling is voordat je doorgaat.',
        },
    ],
    [
        { code: 'time_missing', values: {} },
        {
            field: 'time',
            place: 'field',
            text: 'Kies een afhaalmoment om af te ronden.',
        },
    ],
    [
        { code: 'time_invalid', values: {} },
        { field: 'time', place: 'field', text: NOT_AVAILABLE },
    ],
    [
        { code: 'time_full', values: time },
        {
            field: 'time',
            place: 'field',
            text: 'Dit afhaalmoment is helaas net volgeboekt. Kies een ander tijdstip.',
        },
    ],
    [
        { code: 'time_not_offered', values: time },
        { field: 'time', place: 'field', text: NOT_AVAILABLE },
    ],
    [
        { code: 'day_closed', values: { day: time.day } },
        { field: 'time', place: 'field', text: NOT_AVAILABLE },
    ],
    [
        { code: 'preorder_other_day', values: { day: time.day, dish } },
        {
            field: 'pickup',
            place: 'field',
            text: 'Je winkelmandje bevat voorbestellingen voor verschillende afhaaldagen. Plaats per afhaaldag een aparte bestelling.',
        },
    ],
    [
        {
            code: 'preorder_too_late',
            values: { deadline: '2027-01-08T11:00:00.000Z', dish },
        },
        {
            place: 'message',
            text: 'Voorbestellen van Feestschotel is gesloten.',
        },
    ],
    [
        { code: 'no_time_left', values: {} },
        {
            field: 'pickup',
            place: 'field',
            text: 'Er zijn nu geen afhaaltijden. Neem contact met ons op.',
        },
    ],
    [
        { code: 'payment_not_possible', values: {} },
        {
            place: 'page',
            text: 'Het is niet gelukt om de betaling te starten. Probeer het opnieuw of kies een andere betaalmethode. Neem contact met ons op als het probleem blijft.',
        },
    ],
    [
        { code: 'payment_unanswered', values: {} },
        {
            place: 'page',
            text: 'We maken je betaling klaar. Dit duurt een paar seconden.',
        },
    ],
    [
        { code: 'busy', values: {} },
        {
            place: 'message',
            text: 'Het is erg druk. Probeer het over een paar seconden opnieuw.',
        },
    ],
];

const OF_OTHER_PARTS: readonly ProblemCode[] = [
    'dish_off',
    'choice_off',
    'choice_required',
    'choice_too_few',
    'choice_too_many',
    'not_enough_stock',
    'has_your_allergen',
    'package_incomplete',
    'dish_gone',
    'line_gone',
    'package_gone',
    'too_many_items',
    'too_many_of_dish',
    'too_heavy',
    'too_many_attempts',
    'not_verified',
    'coupon_unknown',
    'coupon_expired',
    'coupon_minimum',
    'coupon_maximum',
    'coupon_used',
    'coupon_stands_alone',
    'coupon_not_for_these',
    'coupon_not_for_all',
    'coupon_not_on_offer',
    'coupon_email',
    'coupon_already_added',
    'points_too_few',
    'points_minimum',
    'points_maximum',
    'refund_too_much',
    'refund_waiting',
    'refund_refused',
    'change_not_exact',
    'not_allowed',
    'needs_confirmation',
    'confirmation_used',
    'confirmation_expired',
    'already_done',
    'not_possible_now',
    'changed_meanwhile',
    'stock_changed',
    'still_used',
    'condition_circle',
    'link_used',
    'link_expired',
    'link_unknown',
    'sign_in_failed',
    'wrong_password',
    'password_too_short',
    'address_in_use',
    'address_blocked',
    'google_in_use',
    'google_unconfirmed',
    'second_step_needed',
    'mail_limit',
    'message_off',
    'postcode_invalid',
    'postcode_unknown',
    'postcode_unavailable',
    'not_found',
];

function textsOfField(detail: object) {
    return checkoutProblemTexts(
        ShopProblem.parse({
            code: ProblemCode.DetailsMissing,
            values: { fields: [detail] },
        }),
        DUTCH,
    );
}

describe('the texts of the checkout', () => {
    it.each(LOCALES)('are sentences in %s, never a code', (locale) => {
        const words = shopWordsIn(locale);
        const problems = [
            ...TEXTS.map(([problem]) => problem),
            {
                code: 'ordering_off',
                values: { reopensAt: '2027-01-10T11:00:00.000Z' },
            } as const,
        ];
        for (const problem of problems) {
            for (const { text } of checkoutProblemTexts(problem, words) ?? []) {
                expect(text).toMatch(/\p{L}{2}/u);
                expect(text).not.toMatch(/[{}<>_]|problems\./);
            }
        }
    });

    it.each(LOCALES)('have an own sentence per field in %s', (locale) => {
        const fields = ['firstName', 'lastName', 'phone', 'email', 'note'];
        const texts = checkoutProblemTexts(
            {
                code: 'details_missing',
                values: {
                    fields: fields.map((field) => ({
                        fault: 'required',
                        field,
                    })),
                },
            },
            shopWordsIn(locale),
        );
        expect(new Set(texts?.map(({ text }) => text)).size).toBe(5);
    });

    it.each(TEXTS)('says what $code means', (problem, expected) => {
        expect(ShopProblem.parse(problem)).toEqual(problem);
        expect(checkoutProblemTexts(problem, DUTCH)).toEqual([expected]);
    });

    it('has a text for every code that no other part has', () => {
        const own = TEXTS.map(([{ code }]) => code);
        expect([...own, ...OF_OTHER_PARTS].toSorted()).toEqual(
            Object.values(ProblemCode).toSorted(),
        );
    });

    it('leaves the codes of another part to that part', () => {
        expect(
            checkoutProblemTexts({ code: 'dish_off', values: { dish } }, DUTCH),
        ).toBeNull();
    });

    it.each([
        ['2027-01-10T11:00:00.000Z', 'zondag 10 januari om 12:00'],
        ['2027-07-10T10:00:00.000Z', 'zaterdag 10 juli om 12:00'],
    ])('says when ordering opens again: %s', (reopensAt, moment) => {
        expect(
            checkoutProblemTexts(
                {
                    code: 'ordering_off',
                    values: { reopensAt },
                },
                DUTCH,
            ),
        ).toEqual([
            {
                place: 'message',
                text: `Online bestellen staat op dit moment uit. Je kunt weer bestellen vanaf ${moment}.`,
            },
        ]);
    });
});

describe('the fields', () => {
    it.each([
        ['firstName', 'Voornaam'],
        ['lastName', 'Achternaam'],
        ['phone', 'Telefoon'],
        ['email', 'E-mailadres'],
        ['note', 'Opmerkingen'],
    ])('names %s as %s', (field, label) => {
        expect(textsOfField({ fault: 'required', field })).toEqual([
            {
                field,
                place: 'field',
                text: `${label} is een verplicht veld.`,
            },
        ]);
    });

    it('names the longest text', () => {
        expect(
            textsOfField({ fault: 'too_long', field: 'note', maximum: 1000 }),
        ).toEqual([
            {
                field: 'note',
                place: 'field',
                text: 'Gebruik maximaal 1000 tekens.',
            },
        ]);
    });

    it.each([
        ['phone', PHONE],
        ['email', EMAIL],
        ['firstName', 'Controleer je gegevens en probeer het opnieuw.'],
    ])('explains a wrong %s', (field, text) => {
        expect(textsOfField({ fault: 'invalid', field })).toEqual([
            { field, place: 'field', text },
        ]);
    });

    it('gives every field its own text, in order', () => {
        const texts = checkoutProblemTexts(
            {
                code: 'details_missing',
                values: {
                    fields: [
                        { fault: 'required', field: 'firstName' },
                        { fault: 'required', field: 'phone' },
                    ],
                },
            },
            DUTCH,
        );
        expect(texts?.map(({ text }) => text)).toEqual([
            'Voornaam is een verplicht veld.',
            'Telefoon is een verplicht veld.',
        ]);
    });

    it('never shows the name of a field it does not know', () => {
        expect(textsOfField({ fault: 'required', field: 'method' })).toEqual([
            {
                place: 'message',
                text: 'Controleer je gegevens en probeer het opnieuw.',
            },
        ]);
    });
});
