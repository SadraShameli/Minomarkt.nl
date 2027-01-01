import { CHOICES } from '@minomarkt/observability/choices';
import { cleanAddress } from '@minomarkt/observability/scrub';
import { splitLocale } from '@minomarkt/shared/locale-path';

const MISSING = '~missing';
const DEEPEST = 5;
const MISSING_STATUS = 404;
const WORDS = [...CHOICES.addressWords, 'file', 'image', 'media', 'static'];
const SCRIPTS = '/_next/static';

export function requestRoute(address: string, status: number): string {
    if (status === MISSING_STATUS) {
        return MISSING;
    }
    const route = cleanAddress(splitLocale(address).pathname, WORDS);
    return route.startsWith(SCRIPTS)
        ? SCRIPTS
        : route.split('/').slice(0, DEEPEST).join('/');
}
