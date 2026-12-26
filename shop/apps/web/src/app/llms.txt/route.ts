import { isProblem } from '@minomarkt/shared/shapes/answers';
import { connection } from 'next/server';

import { environment } from '~/environment';
import { aiText } from '~/features/findability/ai-text';
import { readArticles, readPageLinks } from '~/server/content';
import { readMenu, readSettings, readStatus } from '~/server/shop';

const ORDER_PAGE = '/producten/';

export async function GET(): Promise<Response> {
    await connection();
    const [menu, settings, status, articles, links] = await Promise.all([
        readMenu(),
        readSettings(),
        readStatus(),
        readArticles(),
        readPageLinks(),
    ]);
    if (isProblem(menu) || isProblem(settings) || isProblem(status)) {
        return new Response(null, { status: 503 });
    }
    const { articles: articlesPage } = links;
    const text = aiText({
        articles,
        articlesPage: articlesPage?.address
            ? { address: articlesPage.address, name: articlesPage.name }
            : null,
        menu,
        menuAddress:
            links.menu?.address ?? links.order?.address ?? ORDER_PAGE,
        pickupHours: status.pickupHours,
        settings,
        siteAddress: environment.SITE_ADDRESS,
    });
    return new Response(text, {
        headers: {
            'content-type': 'text/plain; charset=utf-8',
            'x-robots-tag': 'noindex',
        },
    });
}
