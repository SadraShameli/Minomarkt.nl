import { ContentPlace } from '@minomarkt/shared/values/content-place';
import { environment } from '@minomarkt/web/src/environment';

export function addressOfPlace(place: ContentPlace): string {
    return place === ContentPlace.Editor
        ? environment.CMS_ADDRESS
        : environment.SITE_ADDRESS;
}

export function placeOf(headers: Headers): ContentPlace {
    const asked = URL.parse(`https://${headers.get('host') ?? ''}`)?.host;
    const editor = new URL(environment.CMS_ADDRESS).host;
    return asked === editor ? ContentPlace.Editor : ContentPlace.Shop;
}
