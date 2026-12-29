import { isProblem } from '@minomarkt/shared/shapes/answers';
import { connection } from 'next/server';

import { readFactLanguage } from '~/blocks/ordering-facts/read-fact-language';
import { STORE_PAGES } from '~/content/utilities/page-link-list';
import { USUAL_ADDRESSES } from '~/content/utilities/usual-addresses';
import { environment } from '~/environment';
import { aiText } from '~/features/findability/ai-text';
import { readArticles } from '~/server/content/articles';
import { readPageLinks } from '~/server/content/page-links';
import { readPages } from '~/server/content/page-list';
import { readMenu, readSettings } from '~/server/shop';

export async function GET(): Promise<Response> {
    await connection();
    const [menu, settings, articles, links, pages, language] =
        await Promise.all([
            readMenu(),
            readSettings(),
            readArticles(),
            readPageLinks(),
            readPages(),
            readFactLanguage(),
        ]);
    if (isProblem(menu) || isProblem(settings)) {
        return new Response(null, { status: 503 });
    }
    const { articles: articlesPage } = links;
    const isShown = (address: string | undefined) =>
        pages.every((page) => page.address !== address || !page.isOutOfGoogle);
    const text = aiText({
        articles: articles.filter(({ isOutOfGoogle }) => !isOutOfGoogle),
        articlesPage: articlesPage?.address
            ? { address: articlesPage.address, name: articlesPage.name }
            : null,
        language,
        menu,
        menuAddress:
            [links.menu?.address, links.order?.address].find(
                (address) => address && isShown(address),
            ) ?? USUAL_ADDRESSES.order,
        settings,
        siteAddress: environment.SITE_ADDRESS,
        storePages: STORE_PAGES.flatMap((link) => {
            const page = links[link];
            return page?.address && isShown(page.address)
                ? [{ address: page.address, name: page.name }]
                : [];
        }),
    });
    return new Response(text, {
        headers: {
            'content-type': 'text/plain; charset=utf-8',
            'x-robots-tag': 'noindex',
        },
    });
}
