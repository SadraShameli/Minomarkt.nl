import 'server-only';

import { cache } from 'react';
import * as z from 'zod';

import { LinkKind } from '~/content/fields/link';
import { PAGE_LINKS, PageLink } from '~/content/utilities/page-link-list';
import { addressOf } from '~/server/content-address';
import { recordFrom, type RecordView } from '~/server/content-view';

import { readPages } from './pages';
import { readGlobalDocument } from './read';

const ChosenPages = z.record(z.string(), z.unknown());

export type PageLinksView = Readonly<Record<PageLink, RecordView | null>>;

export const readPageLinks = cache(async (): Promise<PageLinksView> => {
    const [stored, pages] = await Promise.all([
        readGlobalDocument('page-links'),
        readPages(),
    ]);
    const chosen = ChosenPages.parse(stored);
    const recordOf = (link: PageLink): RecordView | null => {
        const record = recordFrom('pages', chosen[link]);
        if (record !== null) {
            return record;
        }
        const usual = addressOf(LinkKind.Page, PAGE_LINKS[link].usualAddress);
        const page = pages.find(({ address }) => address === usual);
        return page === undefined
            ? null
            : { address: page.address, id: page.id, name: page.title };
    };
    return {
        about: recordOf(PageLink.About),
        articles: recordOf(PageLink.Articles),
        catering: recordOf(PageLink.Catering),
        contact: recordOf(PageLink.Contact),
        cookies: recordOf(PageLink.Cookies),
        menu: recordOf(PageLink.Menu),
        order: recordOf(PageLink.Order),
        privacy: recordOf(PageLink.Privacy),
        shop: recordOf(PageLink.Shop),
        welcome: recordOf(PageLink.Welcome),
    };
});
