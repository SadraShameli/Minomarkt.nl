import { isProblem } from '@minomarkt/shared/shapes/answers';
import {
    ContentHandle,
    type ContentPerson,
} from '@minomarkt/shared/shapes/content-staff';
import { parseCookies } from 'payload';

import { STAFF_SESSION } from './cookies';
import { comesFromOwnSite } from './own-origin';

export async function exchangeCode(
    code: string,
    state: string,
): Promise<string | null> {
    const { exchangeContentCode } = await import('~/server/shop');
    const answer = await exchangeContentCode({ code, state });
    return isProblem(answer) ? null : answer.handle;
}

export async function readStaff(
    headers: Headers,
    method?: string,
): Promise<ContentPerson | null> {
    const input = ContentHandle.safeParse({
        handle: parseCookies(headers).get(STAFF_SESSION.name),
    });
    if (!input.success || !comesFromOwnSite(headers, method)) {
        return null;
    }
    const { checkContentPerson } = await import('~/server/shop');
    const answer = await checkContentPerson(input.data);
    return isProblem(answer) ? null : answer;
}
