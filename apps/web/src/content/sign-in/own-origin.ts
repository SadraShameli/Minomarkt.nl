import { environment } from '~/environment';
import { isReading } from '~/lib/requests';

const OWN_PLACES: ReadonlySet<string | null> = new Set(['same-origin', 'none']);

function isLinkFromElsewhere(headers: Headers): boolean {
    const isTold = headers.has('sec-fetch-site');
    return (
        isTold &&
        headers.get('sec-fetch-mode') === 'navigate' &&
        headers.get('sec-fetch-dest') === 'document'
    );
}

export function comesFromOwnSite(headers: Headers, method?: string): boolean {
    const origin = headers.get('origin');
    if (origin !== null) {
        return origin === new URL(environment.SITE_ADDRESS).origin;
    }
    if (method !== undefined && !isReading(method)) {
        return false;
    }
    return (
        OWN_PLACES.has(headers.get('sec-fetch-site')) ||
        isLinkFromElsewhere(headers)
    );
}
