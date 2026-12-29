import { visitorAddress as addressIn } from '@minomarkt/observability/visitor-address';

export const UNKNOWN_VISITOR = 'unknown';

export function visitorAddress(headers: Headers): string | null {
    return addressIn(headers.get('x-forwarded-for'));
}
