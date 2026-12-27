import { isProblem } from '@minomarkt/shared/shapes/answers';
import { connection } from 'next/server';

import { USUAL_ADDRESSES } from '~/components/frame/page-addresses';
import { environment } from '~/environment';
import { aiText } from '~/features/findability/ai-text';
import { readArticles, readPageLinks, readPages } from '~/server/content';
import { readMenu, readSettings, readStatus } from '~/server/shop';

export async function GET(): Promise<Response> {
    await connection();
    const [menu, settings, status, articles, links, pages] = await Promise.all([
        readMenu(),
        readSettings(),
        readStatus(),
        readArticles(),
        readPageLinks(),
        readPages(),
    ]);
    if (isProblem(menu) || isProblem(settings) || isProblem(status)) {
        return new Response(null, { status: 503 });
    }
    const { articles: articlesPage } = links;
    const isShown = (address: string | undefined) =>
        !pages.some((page) => page.address === address && page.isOutOfGoogle);
    const text = aiText({
        articles: articles.filter(({ isOutOfGoogle }) => !isOutOfGoogle),
        articlesPage: articlesPage?.address
            ? { address: articlesPage.address, name: articlesPage.name }
            : null,
        menu,
        menuAddress:
            [links.menu?.address, links.order?.address].find(
                (address) => address && isShown(address),
            ) ?? USUAL_ADDRESSES.order,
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
