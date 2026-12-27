import { cleanOldAddress } from '~/content/redirect-values';

import { isOwnPath, isWordPressPath, newPlaceOf } from './fixed-addresses';
import {
    type AddressAnswer,
    AddressAnswerKind,
    type AddressBook,
} from './types';

const MOST_STEPS = 5;
const ANY_SITE = 'https://shop.example.test';
const HOME = '/';
const FILE_NAME = /\.[^/.]+$/;
const LINK_IN_MESSAGE = /^mino_/;
const OLD_NUMBERS = ['p', 'page_id'] as const;
const OLD_KIND = 'post_type';

const GONE = { kind: AddressAnswerKind.Gone } as const;
const REMOVED = { kind: AddressAnswerKind.Removed } as const;
const PAGE = { kind: AddressAnswerKind.Page } as const;
const UNTOUCHED = { kind: AddressAnswerKind.Untouched } as const;

function decodePath(path: string): string | null {
    try {
        return decodeURIComponent(path);
    } catch {
        return null;
    }
}

function hasLinkOfMessage(parameters: URLSearchParams): boolean {
    return [...parameters.keys()].some((name) => LINK_IN_MESSAGE.test(name));
}

function oldNumberOf(parameters: URLSearchParams): number | null {
    for (const name of OLD_NUMBERS) {
        const number = parameters.get(name);
        if (number !== null && /^\d{1,9}$/.test(number)) {
            return Number(number);
        }
    }
    return null;
}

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
    const { pathname, searchParams } = new URL(`${ANY_SITE}${address}`);
    const path = decodePath(pathname);
    return path === null || isOwnPath(path) || hasLinkOfMessage(searchParams);
}

export function resolveAddress(
    address: string,
    { live, oldNumbers, redirects, removed, temporary }: AddressBook,
): AddressAnswer {
    const asked = new URL(`${ANY_SITE}${address}`);
    const askedPath = decodePath(asked.pathname);
    if (askedPath === null || isForOthers(address)) {
        return UNTOUCHED;
    }
    const start = cleanOldAddress(askedPath);
    const kept = new URLSearchParams(asked.searchParams);
    let isTemporary = false;
    let place = new URL(ANY_SITE);
    place.pathname = start;
    const oldNumber = start === HOME ? oldNumberOf(kept) : null;
    if (oldNumber !== null) {
        const found = oldNumbers.get(oldNumber);
        if (found === undefined) {
            return GONE;
        }
        for (const name of [...OLD_NUMBERS, OLD_KIND]) {
            kept.delete(name);
        }
        place = new URL(found, ANY_SITE);
    }
    for (let step = 0; step <= MOST_STEPS; step += 1) {
        const path = decodePath(place.pathname);
        if (path === null) {
            return GONE;
        }
        if (place.origin !== ANY_SITE || live.has(path) || isOwnPath(path)) {
            return path === askedPath && place.origin === ANY_SITE
                ? PAGE
                : moved(addParameters(place, kept), isTemporary);
        }
        if (removed.has(path)) {
            return REMOVED;
        }
        const goal = redirects.get(path);
        if (goal === null) {
            return GONE;
        }
        if (goal !== undefined) {
            isTemporary ||= temporary.has(path);
            place = addParameters(
                new URL(goal, ANY_SITE),
                place.searchParams,
            );
            continue;
        }
        if (isWordPressPath(path)) {
            return GONE;
        }
        const next = newPlaceOf(path);
        if (next === null) {
            return FILE_NAME.test(path) ? UNTOUCHED : GONE;
        }
        const target = new URL(place);
        target.pathname = next.path;
        for (const [name, value] of Object.entries(next.parameters ?? {})) {
            target.searchParams.set(name, value);
        }
        place = target;
    }
    return GONE;
}
