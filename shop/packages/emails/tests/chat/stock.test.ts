import { AlertKind } from '@minomarkt/shared/values/message-kinds';
import { describe, expect, it } from 'vitest';

import { CHAT_MESSAGES } from '@minomarkt/emails/registry';
import { writtenAlert } from './written.ts';

const DISH = 'Pizza Voorbeeld';

describe('alerts about dishes', () => {
    it.each([
        [AlertKind.StockLow, 'Voorraad: 2.', true],
        [AlertKind.StockOut, 'Voorraad: 0.', false],
        [
            AlertKind.StockBelow,
            'Voor bestelling #1042 is er 1 te weinig.',
            false,
        ],
    ])('%s says how much there is', (kind, words, isSilent) => {
        const { buttons, text } = writtenAlert(kind);
        expect(text).toContain(DISH);
        expect(text).toContain(words);
        expect(text).toContain('Thuisbezorgd');
        expect(buttons[0]).toEqual({
            content: '2:s:st::',
            text: 'Open voorraad',
        });
        expect(CHAT_MESSAGES.find(kind).isSilent).toBe(isSilent);
    });

    it('names the choice that ran out', () => {
        expect(writtenAlert(AlertKind.StockOut, 'Met keuze').text).toContain(
            'Pizza Voorbeeld, Dikke bodem is uitverkocht',
        );
    });

    it('leads from a dish that is short to the order', () => {
        const { buttons, text } = writtenAlert(AlertKind.StockBelow);
        expect(text).toContain('bel de klant als het niet meer lukt');
        expect(buttons[1]?.content).toBe('2:s:oc:1042:');
    });

    it.each([
        [AlertKind.DishNoVat, 'Vul het tarief in bij het gerecht.'],
        [
            AlertKind.PreorderNoLimit,
            'Vul bij het gerecht in hoeveel je er kunt maken.',
        ],
        [AlertKind.PublishRefused, 'Er ontbreekt nog: een prijs.'],
    ])('%s says where to fill it in, without a sound', (kind, words) => {
        const { buttons, text } = writtenAlert(kind);
        expect(text).toContain(DISH);
        expect(text).toContain(words);
        expect(buttons).toEqual([
            {
                content: 'https://dashboard.example.test/products/prod_pizza',
                text: 'Open in het dashboard',
            },
        ]);
        expect(CHAT_MESSAGES.find(kind).isSilent).toBe(true);
    });
});
