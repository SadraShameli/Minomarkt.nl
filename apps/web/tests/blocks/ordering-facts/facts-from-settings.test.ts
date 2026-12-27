import { Locale, LOCALES } from '@minomarkt/shared/values/locale';
import { PayMethod, WayToPay, Weekday } from '@minomarkt/shared/values/order';
import { facts } from '@minomarkt/web/tests/features/findability/structured-data/facts';
import { translatorIn } from '@minomarkt/web/tests/translator-in';
import { describe, expect, it } from 'vitest';

import {
    type FactSettings,
    orderingFacts,
} from '~/blocks/ordering-facts/facts-from-settings';

type Days = FactSettings['hours']['groups'][number]['days'];

function daysOpen(weekdays: readonly Weekday[], closes = '21:00'): Days {
    return Object.values(Weekday).map((day) => {
        const isOpen = weekdays.includes(day);
        return {
            closed: !isOpen,
            closes: isOpen ? closes : null,
            day,
            opens: isOpen ? '12:00' : null,
        };
    });
}

function withPickup(days: Days): FactSettings['hours'] {
    return { groups: [{ days, isPickup: true, name: 'Eten afhalen' }] };
}

function settings(changes: Partial<FactSettings> = {}): FactSettings {
    const { company, restaurant } = facts.settings;
    return {
        company: { ...company, phone: '+31200001234' },
        hours: withPickup(daysOpen(Object.values(Weekday))),
        ordering: {
            payMethods: [PayMethod.Ideal],
            waysToPay: [WayToPay.Online],
        } as FactSettings['ordering'],
        pickup: {
            daysAhead: 7,
            holdMinutes: 30,
            leadMinutes: 20,
            ordersPerSlot: 4,
            slotMinutes: 15,
        },
        restaurant,
        ...changes,
    };
}

const IN_DUTCH = {
    common: translatorIn(Locale.Dutch, 'common'),
    locale: Locale.Dutch,
    pay: translatorIn(Locale.Dutch, 'order.pay.sentence'),
    t: translatorIn(Locale.Dutch, 'pages.facts'),
};

function textOf(label: string, changes: Partial<FactSettings> = {}) {
    return orderingFacts(settings(changes), IN_DUTCH)
        .find((fact) => fact.label === label)
        ?.text.replaceAll('\u00A0', ' ');
}

function payingWith(
    payMethods: readonly PayMethod[],
    waysToPay: readonly WayToPay[],
) {
    return {
        ordering: { payMethods, waysToPay } as FactSettings['ordering'],
    };
}

describe('the practical facts', () => {
    it.each(LOCALES)('are all there in %s', (locale) => {
        const facts = orderingFacts(settings(), {
            common: translatorIn(locale, 'common'),
            locale,
            pay: translatorIn(locale, 'order.pay.sentence'),
            t: translatorIn(locale, 'pages.facts'),
        });
        expect(facts).toHaveLength(7);
        expect(facts.every(({ text }) => text !== '')).toBe(true);
    });

    it('stand in the order of today', () => {
        expect(
            orderingFacts(settings(), IN_DUTCH).map(({ label }) => label),
        ).toEqual([
            'Adres',
            'Telefoon',
            'Eten afhalen',
            'Bestellen',
            'Betalen',
            'Parkeren',
            'Bezorgen',
        ]);
    });

    it('follow the pickup settings', () => {
        const pickup = { ...settings().pickup, daysAhead: 3, slotMinutes: 30 };
        expect(textOf('Bestellen', { pickup })).toBe(
            'Je kiest bij het afrekenen een afhaalmoment in blokken van 30 minuten, op zijn vroegst 20 minuten na je bestelling en tot 3 dagen vooruit.',
        );
    });

    it('speak of one day ahead', () => {
        const pickup = { ...settings().pickup, daysAhead: 1 };
        expect(textOf('Bestellen', { pickup })).toContain('tot 1 dag vooruit.');
    });

    it.each([
        [[PayMethod.Ideal], [WayToPay.Online], 'Met iDEAL of Wero'],
        [
            [PayMethod.Ideal],
            [WayToPay.Online, WayToPay.Cash],
            'Met iDEAL of Wero, of contant bij het ophalen',
        ],
        [
            [PayMethod.CreditCard, PayMethod.Ideal],
            [WayToPay.Online, WayToPay.Cash],
            'Met iDEAL of Wero, met kaart, of contant bij het ophalen',
        ],
        [[], [WayToPay.Online], undefined],
    ])('name the ways to pay %j and %j', (methods, ways, sentence) => {
        expect(textOf('Betalen', payingWith(methods, ways))).toBe(sentence);
    });

    it('name the delivery service only with its link', () => {
        const { restaurant } = settings();
        expect(textOf('Bezorgen')).toContain('Thuisbezorgd');
        expect(
            textOf('Bezorgen', {
                restaurant: { ...restaurant, deliveryUrl: '' },
            }),
        ).toBe(
            'Mino Grill & Toast bezorgt niet zelf. Je bestelt online en haalt je eten op in winkelcentrum Voorbeeld, Voorbeeldstraat 1, 1234 AB Voorbeeldstad.',
        );
    });

    it('give the hours in one sentence', () => {
        expect(textOf('Eten afhalen')).toBe('Dagelijks van 12:00 tot 21:00');
        expect(
            textOf('Eten afhalen', {
                hours: withPickup(daysOpen([Weekday.Monday, Weekday.Friday])),
            }),
        ).toBe('Maandag van 12:00 tot 21:00, vrijdag van 12:00 tot 21:00');
    });

    it.each([[{ groups: [] }], [withPickup(daysOpen([]))]])(
        'leave out the hours without open days',
        (hours) => {
            expect(textOf('Eten afhalen', { hours })).toBeUndefined();
        },
    );

    it('leave out the phone without a number', () => {
        const { company } = settings();
        expect(
            textOf('Telefoon', { company: { ...company, phone: '' } }),
        ).toBeUndefined();
    });

    it('take the city when the shopping centre is empty', () => {
        const { company } = settings();
        const address = { ...company.address, locality: '' };
        expect(textOf('Parkeren', { company: { ...company, address } })).toBe(
            'Parkeren is gratis bij Voorbeeldstad.',
        );
    });
});
