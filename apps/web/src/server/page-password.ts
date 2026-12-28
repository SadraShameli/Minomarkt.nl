import 'server-only';

import { createHash, createHmac, timingSafeEqual } from 'node:crypto';

import { LimitName } from '@minomarkt/shared/limits';
import { ProblemCode } from '@minomarkt/shared/problems';
import type { Id } from '@minomarkt/shared/shapes/basics';
import type { ShopProblem } from '@minomarkt/shared/shapes/problem';
import { cookies } from 'next/headers';

import { environment } from '~/environment';
import { privateCookie } from '~/lib/private-cookie';
import { UNKNOWN_VISITOR } from '~/lib/visitor-address';

import {
    type ClosedPage,
    type OpenPage,
    readClosedPage,
    readPage,
    readPagePassword,
} from './content/pages';
import { readVisitorAddress } from './visitor-address';
import { startTry } from './wrong-tries';

const OPEN_SECONDS = 10 * 24 * 60 * 60;

const NOT_FOUND: ShopProblem = { code: ProblemCode.NotFound, values: {} };
const WRONG_PASSWORD: ShopProblem = {
    code: ProblemCode.WrongPassword,
    values: {},
};

function cookieName(id: Id): string {
    return `mino_page_${id}`;
}

function sign(id: Id, password: string): string {
    return createHmac('sha256', environment.PAYLOAD_SECRET)
        .update(`page:${id}:${password}`)
        .digest('base64url');
}

function isSame(one: string, other: string): boolean {
    const hash = (text: string) => createHash('sha256').update(text).digest();
    return timingSafeEqual(hash(one), hash(other));
}

export async function openPage(
    address: string,
    given: string,
): Promise<ShopProblem | null> {
    const page = await readPage(address);
    if (page === null) {
        return NOT_FOUND;
    }
    if (!page.needsPassword) {
        return null;
    }
    const visitor = (await readVisitorAddress()) ?? UNKNOWN_VISITOR;
    const { giveBack, waitSeconds } = await startTry(
        LimitName.PagePassword,
        visitor,
    );
    if (waitSeconds > 0) {
        return {
            code: ProblemCode.TooManyAttempts,
            values: { limit: LimitName.PagePassword, waitSeconds },
        };
    }
    const password = await readPagePassword(page.id);
    if (password !== null && !isSame(given.trim(), password)) {
        return WRONG_PASSWORD;
    }
    await giveBack();
    if (password !== null) {
        (await cookies()).set({
            ...privateCookie(cookieName(page.id)),
            maxAge: OPEN_SECONDS,
            value: sign(page.id, password),
        });
    }
    return null;
}

export async function readOpenedPage(
    page: ClosedPage,
): Promise<OpenPage | null> {
    const pass = (await cookies()).get(cookieName(page.id))?.value;
    if (pass === undefined) {
        return null;
    }
    const password = await readPagePassword(page.id);
    return password !== null && isSame(pass, sign(page.id, password))
        ? readClosedPage(page)
        : null;
}
