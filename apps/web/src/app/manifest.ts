import { SHOP_NAME } from '@minomarkt/shared/shop-name';
import { COLORS } from '@minomarkt/theme/colors';
import type { MetadataRoute } from 'next';
import { connection } from 'next/server';

import { routes } from '~/lib/routes';
import { readSite } from '~/server/content/site';

export default async function manifest(): Promise<MetadataRoute.Manifest> {
    await connection();
    const { icon } = await readSite();
    return {
        background_color: COLORS.white,
        display: 'standalone',
        icons: icon === null ? [] : [{ sizes: 'any', src: icon.address }],
        lang: 'nl',
        name: SHOP_NAME,
        start_url: routes.home,
        theme_color: COLORS['primary-700'],
    };
}
