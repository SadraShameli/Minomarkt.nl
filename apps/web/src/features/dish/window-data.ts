import type * as z from 'zod';

import { documentLocale } from '~/lib/i18n/document-locale';
import { LOCALE_HEADER } from '~/lib/i18n/locale-header';
import { apiRoutes } from '~/lib/routes';

import { DishForWindow, PackageForWindow } from './window-shapes';

const KEPT_MS = 60_000;

interface Kept<Answer> {
    readonly answer: Promise<Answer>;
    readonly until: number;
}

export interface WindowReader<Answer> {
    readonly forget: (address: string) => void;
    readonly read: (address: string) => Promise<Answer>;
}

function windowReader<Answer>(
    addressOf: (address: string) => string,
    shape: z.ZodType<Answer>,
): WindowReader<Answer> {
    const kept = new Map<string, Kept<Answer>>();

    async function ask(address: string): Promise<Answer> {
        const response = await fetch(addressOf(address), {
            headers: { [LOCALE_HEADER]: documentLocale() },
        });
        if (!response.ok) {
            throw new Error(`The window got status ${response.status}.`);
        }
        return shape.parse(await response.json());
    }

    function forget(address: string): void {
        kept.delete(address);
    }

    function read(address: string): Promise<Answer> {
        const known = kept.get(address);
        if (known && known.until > performance.now()) {
            return known.answer;
        }
        const answer = ask(address);
        kept.set(address, { answer, until: performance.now() + KEPT_MS });
        answer.catch(() => {
            if (kept.get(address)?.answer === answer) {
                forget(address);
            }
        });
        return answer;
    }

    return { forget, read };
}

export const dishWindows = windowReader(apiRoutes.dishWindow, DishForWindow);
export const packageWindows = windowReader(
    apiRoutes.packageWindow,
    PackageForWindow,
);
