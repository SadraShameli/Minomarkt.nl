import type { Locale } from '@minomarkt/shared/values/locale';

import { readEnvironment } from '~/environment';

const LONGEST_ANSWER_MS = 10_000;

interface SiteQuestion {
    readonly body?: object;
    readonly language?: Locale;
    readonly longestMs?: number;
    readonly method?: 'GET' | 'POST';
}

export async function askSite(
    address: `/internal/${string}`,
    {
        body,
        language,
        longestMs = LONGEST_ANSWER_MS,
        method = 'GET',
    }: SiteQuestion = {},
): Promise<Response> {
    const { SITE_KEY, SITE_URL } = readEnvironment();
    const place = new URL(address, SITE_URL);
    const answer = await fetch(place, {
        ...(body && { body: JSON.stringify(body) }),
        headers: {
            ...(body && { 'content-type': 'application/json' }),
            ...(language && { 'x-next-intl-locale': language }),
            'x-site-key': SITE_KEY,
        },
        method,
        redirect: 'error',
        signal: AbortSignal.timeout(longestMs),
    });
    if (!answer.ok) {
        const { status } = answer;
        throw Object.assign(
            new Error(`The site answered ${status} to ${place.pathname}.`),
            { code: `site_${status}` },
        );
    }
    return answer;
}

export async function tellSite(
    address: `/internal/${string}`,
    body: object,
): Promise<void> {
    await askSite(address, { body, longestMs: 5000, method: 'POST' });
}
