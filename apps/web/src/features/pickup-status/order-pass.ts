'use server';

import { CodeInput, isProblem } from '@minomarkt/shared/shapes/answers';

import { PAGE_LINKS, PageLink } from '~/content/utilities/page-link-list';
import { readPageLinks } from '~/server/content/page-links';
import { checkOrderPass, readStatus } from '~/server/shop';

import { keepPassCode, readPassCode } from './pass-cookie';

export type TestOrderAnswer =
    | { readonly isOff: boolean; readonly next: null }
    | { readonly next: string };

const NO_ANSWER: TestOrderAnswer = { isOff: false, next: null };
const OFF: TestOrderAnswer = { isOff: true, next: null };

export async function startTestOrder(
    _previous: TestOrderAnswer | null,
    form: FormData,
): Promise<TestOrderAnswer> {
    const input = CodeInput.safeParse({ code: form.get('code') });
    if (!input.success) {
        return OFF;
    }
    const pass = await checkOrderPass(input.data);
    if (isProblem(pass)) {
        return NO_ANSWER;
    }
    if (!pass.works) {
        return OFF;
    }
    await keepPassCode(input.data.code, pass.until);
    const { order } = await readPageLinks();
    return {
        next: order?.address ?? `/${PAGE_LINKS[PageLink.Order].usualAddress}/`,
    };
}

export async function readOrderingForVisitor(): Promise<boolean> {
    const code = await readPassCode();
    if (code === null) {
        return false;
    }
    const status = await readStatus(code);
    return !isProblem(status) && status.orderingOn;
}
