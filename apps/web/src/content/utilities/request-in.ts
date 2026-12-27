import type { Locale } from '@minomarkt/shared/values/locale';
import { isolateObjectProperty, type PayloadRequest } from 'payload';

export function requestIn(
    req: PayloadRequest,
    locale: 'all' | Locale,
): PayloadRequest {
    const own = isolateObjectProperty(req, ['fallbackLocale', 'locale']);
    own.locale = locale;
    return own;
}
