import { logger } from '@minomarkt/observability/logger';
import {
    insideLocalePath,
    localizedPath,
} from '@minomarkt/shared/locale-path';
import { OrderingSettings } from '@minomarkt/shared/settings/ordering';
import type { Locale } from '@minomarkt/shared/values/locale';
import { environment } from '@minomarkt/web/src/environment';
import { after, type NextRequest, NextResponse } from 'next/server';

import { USUAL_ADDRESSES } from '~/content/utilities/usual-addresses';
import { MISSING_PAGE } from '~/lib/missing-page';
import { isReading } from '~/lib/requests';
import { PREVIEW_COOKIE } from '~/server/preview-cookie';

import { keepAddressBook } from './address-book';
import { isForOthers, pathInLanguage, resolveAddress } from './resolve';
import { AddressAnswerKind, type WelcomePage } from './types';
import { rememberUnknown } from './unknown';

const LONGEST_WAIT_MS = 3000;
const LONGEST_FIRST_WAIT_MS = 10_000;

const MAY_CHANGE_BACK = { 'cache-control': 'no-cache' } as const;

const NOT_FOUND = 404;
const GONE_FOR_GOOD = 410;
const LASTING = 308;
const TEMPORARY = 307;

async function askSite(
    init: RequestInit,
    waitMs = LONGEST_WAIT_MS,
): Promise<Response> {
    const answer = await fetch(
        new URL('/internal/addresses', environment.SITE_URL),
        {
            ...init,
            cache: 'no-store',
            headers: {
                'content-type': 'application/json',
                'x-site-key': environment.SITE_KEY,
            },
            redirect: 'error',
            signal: AbortSignal.timeout(waitMs),
        },
    );
    if (!answer.ok) {
        throw new Error('The site gave no good answer');
    }
    return answer;
}

const keeper = keepAddressBook(async (isFirst) => {
    const waitMs = isFirst ? LONGEST_FIRST_WAIT_MS : LONGEST_WAIT_MS;
    return (await askSite({ method: 'GET' }, waitMs)).json();
});

const remember = rememberUnknown((address) =>
    askSite({ body: JSON.stringify({ address }), method: 'POST' }),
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
            status: answer.isTemporary ? TEMPORARY : LASTING,
        });
    }
    const isRemoved = answer.kind === AddressAnswerKind.Removed;
    if (
        (isRemoved || answer.kind === AddressAnswerKind.Gone) &&
        !request.cookies.has(PREVIEW_COOKIE)
    ) {
        if (!isRemoved) {
            after(() => remember(pathname));
        }
        const page = insideLocalePath(MISSING_PAGE, locale);
        return NextResponse.rewrite(new URL(page, request.url), {
            request: { headers },
            status: isRemoved ? GONE_FOR_GOOD : NOT_FOUND,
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
        logger.error(
            `An address was not looked up: ${error instanceof Error ? error.name : 'unknown'}`,
        );
        return null;
    }
}
