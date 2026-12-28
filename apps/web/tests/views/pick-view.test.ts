import { describe, expect, it } from 'vitest';

import { PageLink } from '~/content/utilities/page-link-list';
import type { PageLinksView } from '~/server/content/page-links';
import { pickView, ViewName } from '~/views/pick-view';

import { blockOf, openPage } from './page';

const NO_LINKS: PageLinksView = {
    about: null,
    articles: null,
    catering: null,
    contact: null,
    cookies: null,
    menu: null,
    order: null,
    privacy: null,
    shop: null,
    welcome: null,
};

function linksTo(link: PageLink, id: string): PageLinksView {
    return { ...NO_LINKS, [link]: { address: '/x/', id, name: 'X' } };
}

describe('pickView', () => {
    it.each([
        [PageLink.Shop, ViewName.Store],
        [PageLink.About, ViewName.About],
        [PageLink.Articles, ViewName.KnowledgeBase],
        [PageLink.Menu, ViewName.Menu],
        [PageLink.Privacy, ViewName.Legal],
        [PageLink.Cookies, ViewName.Legal],
    ])('gives the page chosen as %s the view %s', (link, view) => {
        expect(pickView(openPage(), linksTo(link, '1'))).toBe(view);
        expect(pickView(openPage(), linksTo(link, '2'))).toBe(ViewName.Plain);
    });

    it('gives a page without a choice the plain view', () => {
        expect(pickView(openPage(), NO_LINKS)).toBe(ViewName.Plain);
    });

    it.each([
        ['home', ViewName.Home],
        ['catering', ViewName.Catering],
        ['contact', ViewName.Contact],
    ])(
        'gives the block %s its page %s, also at a chosen page',
        (slug, view) => {
            const page = openPage({ blocks: [blockOf(slug), blockOf('form')] });
            expect(pickView(page, NO_LINKS)).toBe(view);
            expect(pickView(page, linksTo(PageLink.Shop, '1'))).toBe(view);
        },
    );

    it.each([PageLink.Order, PageLink.Welcome])(
        'leaves the page chosen as %s to its screen block',
        (link) => {
            const page = openPage({
                blocks: [
                    blockOf('hero-header-compact'),
                    blockOf('product-overview'),
                ],
            });
            expect(pickView(page, linksTo(link, '1'))).toBe(ViewName.Screen);
        },
    );

    it.each([
        ['knowledge-base', ViewName.KnowledgeBase],
        ['menu-book', ViewName.Menu],
        ['accordion', ViewName.Plain],
    ])('gives a page with the block %s the view %s', (slug, view) => {
        const page = openPage({ blocks: [blockOf(slug)] });
        expect(pickView(page, NO_LINKS)).toBe(view);
    });

    it('lets a chosen link win from a screen block', () => {
        const page = openPage({ blocks: [blockOf('cart')] });
        expect(pickView(page, linksTo(PageLink.About, '1'))).toBe(
            ViewName.About,
        );
    });

    it('closes a page behind a password, also the home page', () => {
        const { id, isOutOfGoogle, title, updatedAt } = openPage();
        const page = {
            id,
            isOutOfGoogle,
            needsPassword: true,
            title,
            titleLanguages: [],
            updatedAt,
        } as const;
        for (const address of ['/', '/geheim/']) {
            expect(
                pickView({ ...page, address }, linksTo(PageLink.About, id)),
            ).toBe(ViewName.Password);
        }
    });
});
