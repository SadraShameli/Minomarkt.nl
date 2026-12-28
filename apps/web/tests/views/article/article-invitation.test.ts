import { Locale } from '@minomarkt/shared/values/locale';
import { translatorIn } from '@minomarkt/web/tests/translator-in';
import { describe, expect, it } from 'vitest';

import {
    cateringInvitation,
    orderInvitation,
} from '~/views/article/article-invitation';

import { blockOf, openPage } from '../page';

function catering(article: object | null) {
    return openPage({
        address: '/catering/',
        blocks: [blockOf('catering', { amounts: { article } })],
    });
}

const CHOSEN = { address: '/kennisbank/groep/', id: '7', name: 'Groep' };

const t = translatorIn(Locale.Dutch, 'pages');

describe('the invitation below an article', () => {
    it('leads the chosen article to the request form', () => {
        expect(cateringInvitation('7', catering(CHOSEN), t)).toMatchObject({
            action: {
                title: 'Catering aanvragen',
                url: '/catering/#aanvragen',
            },
            isOrder: false,
            title: 'Eten voor een groep?',
        });
    });

    it.each([
        ['another article', '8', catering(CHOSEN)],
        ['no chosen article', '7', catering(null)],
        ['no block about catering', '7', openPage()],
        ['no page', '7', null],
    ])('is not about catering with %s', (_name, id, page) => {
        expect(cateringInvitation(id, page, t)).toBeNull();
    });

    it('leads every other article to the order page', () => {
        const place = { city: 'Voorbeeldstad', locality: 'De Voorbeeld' };
        expect(orderInvitation('/producten/', place, t)).toEqual({
            action: { title: 'Bestel online', url: '/producten/' },
            isOrder: true,
            text: 'Bestel online bij Mino Grill & Toast en haal je eten warm op in De Voorbeeld, Voorbeeldstad.',
            title: 'Zin gekregen?',
        });
        expect(
            orderInvitation('/producten/', { ...place, locality: '' }, t).text,
        ).toMatch(/warm op in Voorbeeldstad\.$/);
    });
});
