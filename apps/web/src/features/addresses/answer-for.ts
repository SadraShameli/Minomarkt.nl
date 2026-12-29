import { captureError } from '@minomarkt/observability/logger';
import { insideLocalePath, localizedPath } from '@minomarkt/shared/locale-path';
import { OrderingSettings } from '@minomarkt/shared/settings/ordering';
import type { Locale } from '@minomarkt/shared/values/locale';
import { environment } from '@minomarkt/web/src/environment';
import { type NextRequest, NextResponse } from 'next/server';

import { USUAL_ADDRESSES } from '~/content/utilities/usual-addresses';
import { MISSING_PAGE } from '~/lib/missing-page';
import { isReading } from '~/lib/requests';
import { PREVIEW_COOKIE } from '~/server/preview-cookie';

import { keepAddressBook } from './address-book';
import {
    type InsideAddress,
    insideAddress as insideAddressIn,
} from './inside-address';
import { headersOfPage } from './kept-pages';
import { isForOthers, pathInLanguage, resolveAddress } from './resolve';
import { AddressAnswerKind, type WelcomePage } from './types';

const LONGEST_WAIT_MS = 3000;
const LONGEST_FIRST_WAIT_MS = 10_000;

const MAY_CHANGE_BACK = { 'cache-control': 'no-cache' } as const;

const NOT_FOUND = 404;
const LASTING = 308;

async function askSite(waitMs: number): Promise<unknown> {
    const answer = await fetch(
        new URL('/internal/addresses', environment.SITE_URL),
        {
            cache: 'no-store',
            headers: { 'x-site-key': environment.SITE_KEY },
            redirect: 'error',
            signal: AbortSignal.timeout(waitMs),
        },
    );
    if (!answer.ok) {
        throw new Error('The site gave no good answer');
    }
    return answer.json();
}

const keeper = keepAddressBook((isFirst) =>
    askSite(isFirst ? LONGEST_FIRST_WAIT_MS : LONGEST_WAIT_MS),
);

export function readWelcomePage(): WelcomePage | null {
    const known = keeper.read();
    const { cartDays, cartDaysAccount } = OrderingSettings.parse({});
    return known === null
        ? {
              address: USUAL_ADDRESSES.welcome,
              days: { cartDays, cartDaysAccount },
          }
        : known.welcome;
}

export function localPathOf(path: string, locale: Locale): string {
    const known = keeper.read();
    return known === null ? path : pathInLanguage(path, locale, known);
}

export function insideAddress(
    path: string,
    search: string,
    isStaff: boolean,
): InsideAddress {
    return insideAddressIn(keeper.read(), { isStaff, path, search });
}

async function findAnswer(
    request: NextRequest,
    headers: Headers,
    locale: Locale,
): Promise<NextResponse | null> {
    const { pathname, search } = new URL(request.url);
    const address = `${pathname}${search}`;
    if (!isReading(request.method) || isForOthers(address)) {
        return null;
    }
    const known = await keeper.open();
    if (known === null) {
        return null;
    }
    const first = resolveAddress(address, known, locale);
    const answer =
        first.kind === AddressAnswerKind.Gone
            ? resolveAddress(
                  address,
                  (await keeper.readAgain()) ?? known,
                  locale,
              )
            : first;
    if (answer.kind === AddressAnswerKind.Moved) {
        const goal = localizedPath(answer.address, locale);
        return NextResponse.redirect(new URL(goal, request.url), {
            headers: MAY_CHANGE_BACK,
            status: LASTING,
        });
    }
    if (
        answer.kind === AddressAnswerKind.Gone &&
        !request.cookies.has(PREVIEW_COOKIE)
    ) {
        const page = insideLocalePath(MISSING_PAGE, locale);
        return NextResponse.rewrite(new URL(page, request.url), {
            request: { headers: headersOfPage(headers, MISSING_PAGE, search) },
            status: NOT_FOUND,
        });
    }
    return null;
}

export async function answerFor(
    request: NextRequest,
    headers: Headers,
    locale: Locale,
): Promise<NextResponse | null> {
    try {
        return await findAnswer(request, headers, locale);
    } catch (error) {
        captureError(
            new Error('An address was not looked up', { cause: error }),
            { tag: 'addresses' },
        );
        return null;
    }
}
