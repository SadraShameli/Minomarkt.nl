import { environment } from '~/environment';

const READING_METHODS: readonly string[] = new Set(['GET', 'HEAD']);
const OWN_PLACES: readonly (string | null)[] = new Set(['same-origin', 'none']);

function isLinkFromElsewhere(headers: Headers): boolean {
    return (
        headers.get('sec-fetch-site') !== null &&
        headers.get('sec-fetch-mode') === 'navigate' &&
        headers.get('sec-fetch-dest') === 'document'
    );
}

export function comesFromOwnSite(headers: Headers, method?: string): boolean {
    const origin = headers.get('origin');
    if (origin !== null) {
        return origin === new URL(environment.SITE_ADDRESS).origin;
    }
    if (method !== undefined && !READING_METHODS.has(method)) {
        return false;
    }
    return (
        OWN_PLACES.has(headers.get('sec-fetch-site')) ||
        isLinkFromElsewhere(headers)
    );
}
