import { describe, expect, it } from 'vitest';

import { unbroken } from '~/lib/unbroken';

describe('unbroken', () => {
    it.each([
        ['Klaar in 25 minuten', 'Klaar in 25\u00A0minuten'],
        ['2 pizza’s en 3 wraps', '2\u00A0pizza’s en 3\u00A0wraps'],
        ['Een schotel voor 2', 'Een schotel voor\u00A02'],
        ['Open om 16:00 uur', 'Open om 16:00\u00A0uur'],
        ['Van 16:00 tot 21:00', 'Van 16:00\u00A0tot\u00A021:00'],
        ['Tussen 9:30 en 12:00', 'Tussen 9:30\u00A0en\u00A012:00'],
        ['4 min lezen', '4\u00A0min\u00A0lezen'],
        ['Morgen 2 · 16:00', 'Morgen 2\u00A0· 16:00'],
        ['3 mei · 16:00', '3\u00A0mei\u00A0·\u00A016:00'],
        ['Zaterdag 9 januari', 'Zaterdag\u00A09\u00A0januari'],
        ['januari 2027', 'januari\u00A02027'],
        ['Voorbeeldstraat 12', 'Voorbeeldstraat\u00A012'],
        ['Bel 020 000 0000', 'Bel 020\u00A0000\u00A00000'],
        ['Bel 06 0000 0012', 'Bel 06\u00A00000\u00A00012'],
        ['Bij De Mare', 'Bij De\u00A0Mare'],
        ['Coca-Cola', 'Coca-\u2060Cola'],
        ['A platter for 2', 'A platter for\u00A02'],
        ['Sonntag, 10. Januar', 'Sonntag,\u00A010.\u00A0Januar'],
        ['Samstag, 10. April', 'Samstag,\u00A010.\u00A0April'],
        ['Von 16:00 bis 21:00', 'Von 16:00\u00A0bis\u00A021:00'],
        ['10 Ocak 2027', '10\u00A0Ocak\u00A02027'],
        ['من 16:00 إلى 21:00', 'من 16:00\u00A0إلى\u00A021:00'],
        ['از 16:00 تا 21:00', 'از 16:00\u00A0تا\u00A021:00'],
        ['سه\u200Cشنبه 5 ژانویه', 'سه\u200Cشنبه\u00A05\u00A0ژانویه'],
        ['niedziela, 10 stycznia', 'niedziela,\u00A010\u00A0stycznia'],
        ['Набір для 2 осіб', 'Набір для\u00A02\u00A0осіб'],
    ])('holds "%s" together', (text, joined) => {
        expect(unbroken(text)).toBe(joined);
    });

    it('changes nothing the second time', () => {
        const once = unbroken('3 mei · 16:00 tot 21:00, Coca-Cola');
        expect(unbroken(once)).toBe(once);
    });

    it.each([
        'Voor € 12,50 per persoon',
        'Vers van de grill',
        'Pizza · Wrap',
        'https://shop.example.test/menu/?page=2&size=30',
        'pk_test_12ab34cd',
        '',
    ])('leaves "%s" as it is', (text) => {
        expect(unbroken(text)).toBe(text);
    });
});
