import { describe, expect, it } from 'vitest';

import { coolingOffText } from '~/features/order/pay/order-conditions';

const FRESH = 'Voor vers eten geldt geen wettelijke bedenktijd.';

describe('the text on the cooling-off period', () => {
    it('is one sentence for fresh food', () => {
        expect(coolingOffText({ answer: 'none', dishes: [] })).toEqual({
            hasPeriod: false,
            text: FRESH,
        });
    });

    it.each([
        [['Cola'], 'Cola'],
        [['Cola', 'Ayran'], 'Cola en Ayran'],
        [['Cola', 'Ayran', 'Water'], 'Cola, Ayran en Water'],
        [['Cola', 'Ayran', 'Cola'], 'Cola en Ayran'],
    ])('names %j', (dishes, names) => {
        expect(coolingOffText({ answer: 'part', dishes })).toEqual({
            hasPeriod: true,
            text: `${FRESH} Voor ${names} heb je na het afhalen 14 dagen bedenktijd.`,
        });
    });

    it('says nothing of fresh food when there is none', () => {
        expect(coolingOffText({ answer: 'all', dishes: [] })).toEqual({
            hasPeriod: true,
            text: 'Je hebt na het afhalen 14 dagen bedenktijd.',
        });
    });
});
