import type { Id } from '@minomarkt/shared/shapes/basics';
import type * as z from 'zod';

import { documentLocale } from '~/lib/i18n/document-locale';
import { LOCALE_HEADER } from '~/lib/i18n/locale-header';

export const OTHER_PERSON = 409;

export class SiteRefusal extends Error {
    public constructor(public readonly status: number) {
        super(`The site got status ${status}.`);
        this.name = 'SiteRefusal';
    }
}

export async function askSite<Shape extends z.ZodType>(
    address: string,
    shape: Shape,
    signal?: AbortSignal,
    headers: Readonly<Record<string, string>> = {},
): Promise<z.output<Shape>> {
    const response = await fetch(address, {
        headers: { ...headers, [LOCALE_HEADER]: documentLocale() },
        ...(signal && { signal }),
    });
    if (!response.ok) {
        throw new SiteRefusal(response.status);
    }
    return shape.parse(await response.json());
}
