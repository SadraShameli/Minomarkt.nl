import { Id } from '@minomarkt/shared/shapes/basics';
import { StaffPerson } from '@minomarkt/shared/shapes/staff';
import { parseCookies } from 'payload';
import * as z from 'zod';

import { environment } from '~/environment';

import { STAFF_SESSION } from './cookies';
import { comesFromOwnSite } from './own-origin';

const LONGEST_WAIT_MS = 3000;

const REFUSED: readonly number[] = [401, 403];

const Handle = z.string().regex(/^[\w-]{43,200}$/);

const ExchangeAnswer = z.object({ handle: Handle });

const ContentPerson = StaffPerson.pick({ name: true, role: true }).extend({
    userId: Id,
});
type ContentPerson = z.infer<typeof ContentPerson>;

async function askMedusa<Shape extends z.ZodType>(
    question: 'check' | 'exchange',
    body: Readonly<Record<string, string>>,
    shape: Shape,
): Promise<z.infer<Shape> | null> {
    try {
        const response = await fetch(
            new URL(`/internal/staff/${question}`, environment.MEDUSA_URL),
            {
                body: JSON.stringify(body),
                cache: 'no-store',
                headers: {
                    'content-type': 'application/json',
                    'x-site-key': environment.SITE_KEY,
                },
                method: 'POST',
                redirect: 'error',
                signal: AbortSignal.timeout(LONGEST_WAIT_MS),
            },
        );
        if (REFUSED.includes(response.status)) {
            return null;
        }
        if (!response.ok) {
            throw new Error(`Medusa answered ${response.status}.`);
        }
        return shape.parse(await response.json());
    } catch (error) {
        console.error(`The staff question "${question}" has no answer.`, error);
        return null;
    }
}

export async function exchangeCode(
    code: string,
    state: string,
): Promise<string | null> {
    const answer = await askMedusa('exchange', { code, state }, ExchangeAnswer);
    return answer?.handle ?? null;
}

export async function readStaff(
    headers: Headers,
    method?: string,
): Promise<ContentPerson | null> {
    const handle = Handle.safeParse(
        parseCookies(headers).get(STAFF_SESSION.name),
    );
    if (!handle.success || !comesFromOwnSite(headers, method)) {
        return null;
    }
    return askMedusa('check', { handle: handle.data }, ContentPerson);
}
