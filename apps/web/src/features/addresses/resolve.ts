import { insideLocalePath, splitLocale } from '@minomarkt/shared/locale-path';
import type { Locale } from '@minomarkt/shared/values/locale';

import { cleanAddress } from '~/content/utilities/redirect-values';
import { decodePath } from '~/lib/paths';

import { isOwnPath } from './fixed-addresses';
import {
    type AddressAnswer,
    AddressAnswerKind,
    type AddressBook,
} from './types';

const MOST_STEPS = 5;
const ANY_SITE = 'https://shop.example.test';
const FILE_NAME = /\.[^/.]+$/;

const GONE = { kind: AddressAnswerKind.Gone } as const;
const REMOVED = { kind: AddressAnswerKind.Removed } as const;
const PAGE = { kind: AddressAnswerKind.Page } as const;
const UNTOUCHED = { kind: AddressAnswerKind.Untouched } as const;

function moved(target: URL, isTemporary: boolean): AddressAnswer {
    return {
        address:
            target.origin === ANY_SITE
                ? `${target.pathname}${target.search}${target.hash}`
                : target.href,
        isTemporary,
        kind: AddressAnswerKind.Moved,
    };
}

function addParameters(target: URL, parameters: URLSearchParams): URL {
    const whole = new URL(target);
    const own = new Set(target.searchParams.keys());
    for (const [name, value] of parameters) {
        if (!own.has(name)) {
            whole.searchParams.append(name, value);
        }
    }
    return whole;
}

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
    const { dutch, live, redirects, removed, temporary } = book;
    const asked = new URL(`${ANY_SITE}${address}`);
    const askedPath = decodePath(asked.pathname);
    if (askedPath === null || isForOthers(address)) {
        return UNTOUCHED;
    }
    let isTemporary = false;
    let place = new URL(ANY_SITE);
    place.pathname = cleanAddress(askedPath);
    for (let step = 0; step <= MOST_STEPS; step += 1) {
        const path = decodePath(place.pathname);
        if (path === null) {
            return GONE;
        }
        if (place.origin !== ANY_SITE) {
            return moved(addParameters(place, asked.searchParams), isTemporary);
        }
        if (live.has(path) || dutch.has(path) || isOwnPath(path)) {
            const right = pathInLanguage(path, locale, book);
            if (right === askedPath) {
                return PAGE;
            }
            if (step === 0 && right !== path) {
                return GONE;
            }
            place.pathname = right;
            return moved(addParameters(place, asked.searchParams), isTemporary);
        }
        if (removed.has(path)) {
            return REMOVED;
        }
        const goal = redirects.get(path);
        if (goal === undefined) {
            return FILE_NAME.test(path) ? UNTOUCHED : GONE;
        }
        if (goal === null) {
            return GONE;
        }
        isTemporary ||= temporary.has(path);
        place = addParameters(new URL(goal, ANY_SITE), place.searchParams);
    }
    return GONE;
}
