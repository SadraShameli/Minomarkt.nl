import { localizedPath } from '@minomarkt/shared/locale-path';
import { mayLeave, OutsideService } from '@minomarkt/shared/mode';
import { LOCALES } from '@minomarkt/shared/values/locale';
import type { MetadataRoute } from 'next';
import { connection } from 'next/server';

import { environment } from '~/environment';
import { apiRoutes, folders, routes } from '~/lib/routes';
import { startContent } from '~/server/content/start';

const EVERYBODY = '*';
const CLOSED_PAGES = [
    routes.cart,
    routes.checkout.index,
    routes.account.index,
    routes.search,
];
const CLOSED_ADDRESSES = [
    ...LOCALES.flatMap((locale) =>
        CLOSED_PAGES.map((address) => localizedPath(address, locale)),
    ),
    folders.admin,
    `${folders.api}/`,
    `${folders.preview}/`,
];

export default async function robots(): Promise<MetadataRoute.Robots> {
    await connection();
    void startContent();
    if (!mayLeave(OutsideService.SearchEngines)) {
        return { rules: { disallow: '/', userAgent: EVERYBODY } };
    }
    return {
        rules: {
            allow: apiRoutes.mediaFiles,
            disallow: CLOSED_ADDRESSES,
            userAgent: EVERYBODY,
        },
        sitemap: new URL(routes.sitemap, environment.SITE_ADDRESS).href,
    };
}
