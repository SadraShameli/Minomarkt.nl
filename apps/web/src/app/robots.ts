import { mayLeave, OutsideService } from '@minomarkt/shared/mode';
import type { MetadataRoute } from 'next';
import { connection } from 'next/server';

import { environment } from '~/environment';
import { apiRoutes, folders, routes } from '~/lib/routes';

const EVERYBODY = '*';
const CLOSED_ADDRESSES = [
    routes.cart,
    routes.checkout.index,
    routes.account.index,
    folders.admin,
    `${folders.api}/`,
    `${folders.preview}/`,
    '/*?s=',
    '/*?add-to-cart=',
];

export default async function robots(): Promise<MetadataRoute.Robots> {
    await connection();
    if (!mayLeave(OutsideService.SearchEngines)) {
        return { rules: { disallow: '/', userAgent: EVERYBODY } };
    }
    return {
        rules: {
            allow: apiRoutes.photoFiles,
            disallow: CLOSED_ADDRESSES,
            userAgent: EVERYBODY,
        },
        sitemap: new URL(routes.sitemap, environment.SITE_ADDRESS).href,
    };
}
