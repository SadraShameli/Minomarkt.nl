import { insideLocalePath, splitLocale } from '@minomarkt/shared/locale-path';
import type { Locale } from '@minomarkt/shared/values/locale';

import { cleanPath, decodePath } from '~/lib/paths';

import { isFile, isOwnPath } from './fixed-addresses';
import {
    type AddressAnswer,
    AddressAnswerKind,
    type AddressBook,
} from './types';

const ANY_SITE = 'https://shop.example.test';

const GONE = { kind: AddressAnswerKind.Gone } as const;
const PAGE = { kind: AddressAnswerKind.Page } as const;
const UNTOUCHED = { kind: AddressAnswerKind.Untouched } as const;

export function isForOthers(address: string): boolean {
    const path = decodePath(new URL(`${ANY_SITE}${address}`).pathname);
    return path === null || isOwnPath(path);
}

export function pathInLanguage(
    path: string,
    locale: Locale,
    { dutch, live, local }: AddressBook,
): string {
    const known = live.has(path) ? path : (dutch.get(path) ?? path);
    const own = local.get(known)?.[locale];
    return own === undefined
        ? known
        : splitLocale(insideLocalePath(own, locale)).pathname;
}

export function resolveAddress(
    address: string,
    book: AddressBook,
    locale: Locale,
): AddressAnswer {
    const target = new URL(`${ANY_SITE}${address}`);
    const asked = decodePath(target.pathname);
    if (asked === null || isForOthers(address)) {
        return UNTOUCHED;
    }
    const path = cleanPath(asked);
    if (!book.live.has(path) && !book.dutch.has(path) && !isOwnPath(path)) {
        return isFile(path) ? UNTOUCHED : GONE;
    }
    const right = pathInLanguage(path, locale, book);
    if (right === asked) {
        return PAGE;
    }
    if (right !== path) {
        return GONE;
    }
    target.pathname = right;
    return {
        address: `${target.pathname}${target.search}`,
        kind: AddressAnswerKind.Moved,
    };
}
