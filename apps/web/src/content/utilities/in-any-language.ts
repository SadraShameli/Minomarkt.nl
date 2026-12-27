import { LOCALES } from '@minomarkt/shared/values/locale';
import type { Where } from 'payload';

export function hasAddress(address: string): Where {
    return {
        or: LOCALES.map((locale) => ({
            [`address.${locale}`]: { equals: address },
        })),
    };
}
