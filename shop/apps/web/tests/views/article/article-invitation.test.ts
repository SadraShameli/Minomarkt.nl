import { describe, expect, it } from 'vitest';

import {
    cateringInvitation,
    orderInvitation,
} from '~/views/article/article-invitation';

import { blockOf, openPage } from '../page';

function catering(form: Readonly<Record<string, unknown>> | null) {
    return openPage({
        address: '/catering/',
        blocks: [
            blockOf('split-icon'),
            ...(form === null ? [] : [blockOf('form', form)]),
        ],
    });
}

const CHOSEN = { address: '/kennisbank/groep/', id: '7', name: 'Groep' };

describe('the invitation below an article', () => {
    it('leads the chosen article to the request form', () => {
        const page = catering({ amountsArticle: CHOSEN, anchor: 'aanvraag' });
        expect(cateringInvitation('7', page)).toMatchObject({
            action: { title: 'Catering aanvragen', url: '/catering/#aanvraag' },
            isOrder: false,
            title: 'Eten voor een groep?',
        });
    });

    it('leads to the page when the form has no name', () => {
        const page = catering({ amountsArticle: CHOSEN, anchor: null });
        expect(cateringInvitation('7', page)?.action.url).toBe('/catering/');
    });

    it.each([
        ['another article', '8', catering({ amountsArticle: CHOSEN })],
        ['no chosen article', '7', catering({ amountsArticle: null })],
        ['no form', '7', catering(null)],
        ['no page', '7', null],
    ])('is not about catering with %s', (_name, id, page) => {
        expect(cateringInvitation(id, page)).toBeNull();
    });

    it('leads every other article to the order page', () => {
        const place = { city: 'Voorbeeldstad', locality: 'De Voorbeeld' };
        expect(orderInvitation('/producten/', place)).toEqual({
            action: { title: 'Bestel online', url: '/producten/' },
            isOrder: true,
            text: 'Bestel online bij Mino Grill & Toast en haal je eten warm op in De Voorbeeld, Voorbeeldstad.',
            title: 'Zin gekregen?',
        });
        expect(
            orderInvitation('/producten/', { ...place, locality: '' }).text,
        ).toMatch(/warm op in Voorbeeldstad\.$/);
    });
});
