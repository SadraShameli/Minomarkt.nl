import type { Photo } from '@minomarkt/shared/shapes/catalogue';

import type { ShopDetails } from '../define.ts';

const WIDTH = '256';
const QUALITY = '75';

export function photoAddress({ address }: Photo, { siteUrl }: ShopDetails) {
    const sized = new URL('/_next/image', siteUrl);
    sized.search = new URLSearchParams({
        url: address,
        w: WIDTH,
        q: QUALITY,
    }).toString();
    return sized.href;
}
