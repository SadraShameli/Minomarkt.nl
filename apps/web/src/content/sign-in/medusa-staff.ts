import { isProblem } from '@minomarkt/shared/shapes/answers';
import {
    ContentHandleInput,
    type ContentPerson,
} from '@minomarkt/shared/shapes/content-staff';
import type { ContentPlace } from '@minomarkt/shared/values/content-place';
import { parseCookies } from 'payload';

import { STAFF_SESSION } from './cookies';
import { comesFromOwnSite } from './own-origin';
import { placeOf } from './place';

export async function exchangeCode(
    code: string,
    state: string,
    place: ContentPlace,
): Promise<string | null> {
    const { exchangeContentCode } = await import('~/server/shop');
    const answer = await exchangeContentCode({ code, place, state });
    return isProblem(answer) ? null : answer.handle;
}

export async function readStaff(
    headers: Headers,
    method?: string,
): Promise<ContentPerson | null> {
    const input = ContentHandleInput.safeParse({
        handle: parseCookies(headers).get(STAFF_SESSION.name),
        place: placeOf(headers),
    });
    if (!input.success || !comesFromOwnSite(headers, method)) {
        return null;
    }
    const { checkContentPerson } = await import('~/server/shop');
    const answer = await checkContentPerson(input.data);
    return isProblem(answer) ? null : answer;
}
