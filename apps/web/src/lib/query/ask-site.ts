import type { Id } from '@minomarkt/shared/shapes/basics';
import type * as z from 'zod';

import { documentLocale } from '~/lib/i18n/document-locale';
import { LOCALE_HEADER } from '~/lib/i18n/locale-header';
import { PAGE_PERSON } from '~/lib/page-person';

export async function askSite<Shape extends z.ZodType>(
    address: string,
    shape: Shape,
    signal?: AbortSignal,
    owner: Id | null = null,
): Promise<z.output<Shape>> {
    const response = await fetch(address, {
        headers: {
            [LOCALE_HEADER]: documentLocale(),
            ...(owner !== null && { [PAGE_PERSON]: owner }),
        },
        ...(signal && { signal }),
    });
    if (!response.ok) {
        throw new Error(`The site got status ${response.status}.`);
    }
    return shape.parse(await response.json());
}
