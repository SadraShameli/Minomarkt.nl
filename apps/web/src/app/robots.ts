import { mayLeave, OutsideService } from '@minomarkt/shared/mode';
import type { MetadataRoute } from 'next';
import { connection } from 'next/server';

import { environment } from '~/environment';

const EVERYBODY = '*';
const PHOTO_FILES = '/api/media/file/';
const CLOSED_ADDRESSES = [
    '/cart/',
    '/afrekenen/',
    '/account/',
    '/admin',
    '/api/',
    '/voorbeeld/',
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
            allow: PHOTO_FILES,
            disallow: CLOSED_ADDRESSES,
            userAgent: EVERYBODY,
        },
        sitemap: new URL('/sitemap.xml', environment.SITE_ADDRESS).href,
    };
}
