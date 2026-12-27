import { createHash, timingSafeEqual } from 'node:crypto';

import {
    hasLanguage,
    insideLocalePath,
    isInOneLanguage,
    localizedPath,
    splitLocale,
} from '@minomarkt/shared/locale-path';
import {
    mayLeave,
    OutsideService,
    readMode,
    ShopMode,
} from '@minomarkt/shared/mode';
import {
    DEFAULT_LOCALE,
    type Locale,
    localeOr,
} from '@minomarkt/shared/values/locale';
import { NextRequest, NextResponse } from 'next/server';

import { answerFor, localPathOf } from '~/features/addresses';
import {
    isFile,
    isPlaceWithoutLanguage,
    isWithoutSlash,
} from '~/features/addresses/fixed-addresses';
import { mayBeKept } from '~/features/addresses/kept-pages';
import { keepWelcomeVisit } from '~/features/cart/welcome/keep-visit';
import { isPrivateAddress } from '~/features/measuring/private-address';
import {
    checkoutPolicy,
    isCheckout,
    NONCE_HEADER,
    POLICY_HEADER,
} from '~/lib/checkout-policy';
import { chosenLocale, localeOfBrowser } from '~/lib/i18n/choose-locale';
import { LOCALE_COOKIE, LOCALE_COOKIE_SECONDS } from '~/lib/i18n/locale-cookie';
import { LOCALE_HEADER } from '~/lib/i18n/locale-header';
import { MADE_PER_VISIT } from '~/lib/made-per-visit';
import { MISSING_PAGE } from '~/lib/missing-page';
import { decodePath, isUnder } from '~/lib/paths';
import { isPersonOpeningPage, isReading } from '~/lib/requests';
import { apiRoutes, folders, routes } from '~/lib/routes';
import { SITE_POLICY } from '~/lib/site-policy';
import { visitorAddress } from '~/lib/visitor-address';

import { environment } from './environment';

const SITE_KEY_HEADER = 'x-site-key';
const VISITOR_HEADER = 'x-visitor-ip';
const OWN_HEADERS = [
    LOCALE_HEADER,
    NONCE_HEADER,
    POLICY_HEADER,
    SITE_KEY_HEADER,
    VISITOR_HEADER,
] as const;

interface MachineAddress {
    readonly method: 'GET' | 'POST';
    readonly path: RegExp;
}

const MACHINE_ADDRESSES: readonly MachineAddress[] = [
    { method: 'POST', path: /^\/api\/webhooks\/(?:brevo|mollie)$/ },
    { method: 'POST', path: /^\/api\/webhooks\/telegram\/[^/]+$/ },
    {
        method: 'POST',
        path: /^\/api\/print\/connector\/(?:begin|claim|heartbeat|result)$/,
    },
    { method: 'POST', path: /^\/api\/mail-events$/ },
    { method: 'GET', path: /^\/print\/receipt-(?:a4|thermal)\.css$/ },
];

const ONLY_ON_THE_SITE = /^\/api(?=\/)/;

const STOP_MESSAGES = 'mino_review_optout';

const BROWSER = 'user-agent';
const ASKED_FOR = 'sec-fetch-dest';
const ASKED_BY_SCRIPT = 'empty';
const WITHOUT_PAGES = [folders.api, folders.monitoring] as const;

const ONLY_HTTPS = 'upgrade-insecure-requests';
const HTTPS_PERIOD = 'max-age=15811200';

export const config = {
    matcher: '/((?!_next/static/|_next/image|api/media(?:/|$)).*)',
};

interface Asked {
    readonly headers: Headers;
    readonly locale: Locale;
    readonly named: Locale | null;
    readonly path: string;
    readonly plain: NextRequest;
}

function cameOverHttps(request: NextRequest): boolean {
    return request.headers.get('x-forwarded-proto') === 'https';
}

function hash(value: string): Buffer {
    return createHash('sha256').update(value).digest();
}

function hasSiteKey(request: NextRequest): boolean {
    const given = request.headers.get(SITE_KEY_HEADER);
    return (
        given !== null &&
        timingSafeEqual(hash(given), hash(environment.SITE_KEY))
    );
}

function needsSlash(request: NextRequest, path: string): boolean {
    return (
        isReading(request.method) &&
        !path.endsWith('/') &&
        !isFile(path) &&
        !isWithoutSlash(path)
    );
}

function withoutOwnHeaders(request: NextRequest): Headers {
    const headers = new Headers(request.headers);
    for (const name of OWN_HEADERS) {
        headers.delete(name);
    }
    return headers;
}

function passToMedusa(
    { headers: incoming, method, nextUrl }: NextRequest,
    headers: Headers,
): NextResponse | null {
    const isForMedusa = MACHINE_ADDRESSES.some(
        (address) =>
            address.method === method && address.path.test(nextUrl.pathname),
    );
    if (!isForMedusa) {
        return null;
    }
    const target = new URL(
        nextUrl.pathname.replace(ONLY_ON_THE_SITE, ''),
        environment.MEDUSA_URL,
    );
    target.search = nextUrl.search;
    const signed = new Headers(headers);
    signed.set(SITE_KEY_HEADER, environment.SITE_KEY);
    const visitor = visitorAddress(incoming);
    if (visitor !== null) {
        signed.set(VISITOR_HEADER, visitor);
    }
    return NextResponse.rewrite(target, { request: { headers: signed } });
}

function headersForPage({ headers, plain }: Asked, path: string): Headers {
    if (
        headers.get(ASKED_FOR) === ASKED_BY_SCRIPT ||
        WITHOUT_PAGES.some((folder) => isUnder(path, folder)) ||
        mayBeKept(path, plain.nextUrl.search)
    ) {
        return headers;
    }
    const marked = new Headers(headers);
    marked.set(
        BROWSER,
        `${headers.get(BROWSER) ?? ''} ${MADE_PER_VISIT}`.trim(),
    );
    return marked;
}

function showInside(
    asked: Asked,
    path: string,
    init: ResponseInit = {},
): NextResponse {
    const { locale, plain } = asked;
    const headers = headersForPage(asked, path);
    const target = new URL(plain.url);
    if (hasLanguage(path)) {
        target.pathname = insideLocalePath(path, locale);
    } else if (path === plain.nextUrl.pathname) {
        return NextResponse.next({ ...init, request: { headers } });
    } else {
        target.pathname = path;
    }
    return NextResponse.rewrite(target, { ...init, request: { headers } });
}

function sendTo({ plain }: Asked, path: string, status: number): NextResponse {
    const target = new URL(plain.url);
    target.pathname = path;
    return NextResponse.redirect(target, status);
}

function pageShownAtHome({
    method,
    nextUrl: { searchParams },
}: NextRequest): string | undefined {
    if (!searchParams.has(STOP_MESSAGES)) {
        return undefined;
    }
    return method === 'POST' ? apiRoutes.stopMessages : routes.stopMessages;
}

function showAtHome(asked: Asked): NextResponse | null {
    const page =
        asked.path === routes.home ? pageShownAtHome(asked.plain) : undefined;
    return page === undefined ? null : showInside(asked, page);
}

function languageToGoTo({ named, plain }: Asked): Locale | null {
    if (named !== null) {
        return named === DEFAULT_LOCALE ? named : null;
    }
    if (
        !isPersonOpeningPage(plain) ||
        isPrivateAddress(plain.url) ||
        !isInOneLanguage(plain.nextUrl.pathname)
    ) {
        return null;
    }
    const wanted = chosenLocale({
        accepted: plain.headers.get('accept-language'),
        kept: plain.cookies.get(LOCALE_COOKIE)?.value,
    });
    return wanted === DEFAULT_LOCALE ? null : wanted;
}

function sendToLanguage(asked: Asked): NextResponse | null {
    const { path, plain } = asked;
    const wanted =
        isReading(plain.method) && hasLanguage(path)
            ? languageToGoTo(asked)
            : null;
    return wanted === null
        ? null
        : sendTo(
              asked,
              localizedPath(
                  localPathOf(plain.nextUrl.pathname, wanted),
                  wanted,
              ),
              307,
          );
}

function sendToSlash(request: NextRequest, asked: Asked): NextResponse | null {
    const { path, plain } = asked;
    const { pathname } = plain.nextUrl;
    const whole = needsSlash(plain, path) ? `${pathname}/` : pathname;
    const right = localizedPath(whole, asked.named ?? DEFAULT_LOCALE);
    return isReading(request.method) && right !== request.nextUrl.pathname
        ? sendTo(asked, right, 308)
        : null;
}

function showPage(asked: Asked): NextResponse {
    const { headers, path, plain } = asked;
    if (!isCheckout(path)) {
        return showInside(asked, path);
    }
    const nonce = Buffer.from(crypto.randomUUID()).toString('base64');
    const policy = checkoutPolicy({
        address: plain.url,
        cookies: plain.headers.get('cookie') ?? '',
        nonce,
    });
    const withNonce = new Headers(headers);
    withNonce.set(NONCE_HEADER, nonce);
    withNonce.set(POLICY_HEADER, policy);
    return showInside({ ...asked, headers: withNonce }, path, {
        headers: { [POLICY_HEADER]: policy },
    });
}

function withoutLanguage(request: NextRequest, pathname: string): NextRequest {
    if (pathname === request.nextUrl.pathname) {
        return request;
    }
    const address = new URL(request.url);
    address.pathname = pathname;
    const { headers, method } = request;
    return new NextRequest(address, { headers, method });
}

function readAsked(request: NextRequest): Asked | null {
    const { locale: named, pathname } = splitLocale(request.nextUrl.pathname);
    const path = decodePath(pathname);
    if (path === null) {
        return null;
    }
    const asksForPart = named === null && !hasLanguage(path);
    const locale = asksForPart
        ? localeOr(request.headers.get(LOCALE_HEADER), DEFAULT_LOCALE)
        : (named ?? DEFAULT_LOCALE);
    const headers = withoutOwnHeaders(request);
    headers.set(LOCALE_HEADER, locale);
    const plain = withoutLanguage(request, pathname);
    return { headers, locale, named, path, plain };
}

async function answer(
    request: NextRequest,
    asked: Asked,
): Promise<NextResponse> {
    const { headers, locale, named, path, plain } = asked;
    if (
        named !== null &&
        (!hasLanguage(path) || !isInOneLanguage(request.nextUrl.pathname))
    ) {
        return showInside(asked, MISSING_PAGE, { status: 404 });
    }
    if (isUnder(path, folders.internal) && !hasSiteKey(request)) {
        return new NextResponse(null, { status: 404 });
    }
    const forMedusa = passToMedusa(request, headers);
    if (forMedusa !== null) {
        return forMedusa;
    }
    if (!hasLanguage(path) && !isPlaceWithoutLanguage(path)) {
        return showInside(asked, MISSING_PAGE, { status: 404 });
    }
    return (
        sendToLanguage(asked) ??
        showAtHome(asked) ??
        (await answerFor(plain, headers, locale)) ??
        sendToSlash(request, asked) ??
        showPage(asked)
    );
}

function keepLanguage({ named, plain }: Asked, response: NextResponse): void {
    if (
        named === null ||
        response.status >= 400 ||
        !isPersonOpeningPage(plain)
    ) {
        return;
    }
    const kept = plain.cookies.get(LOCALE_COOKIE)?.value;
    const known = kept ?? localeOfBrowser(plain.headers.get('accept-language'));
    if (known !== named) {
        response.cookies.set({
            maxAge: LOCALE_COOKIE_SECONDS,
            name: LOCALE_COOKIE,
            path: '/',
            sameSite: 'lax',
            secure: cameOverHttps(plain),
            value: named,
        });
    }
}

export async function proxy(request: NextRequest): Promise<NextResponse> {
    const asked = readAsked(request);
    if (asked === null) {
        return new NextResponse(null, { status: 400 });
    }
    const response = await answer(request, asked);
    keepLanguage(asked, response);
    keepWelcomeVisit(asked.plain, response);
    if (hasLanguage(asked.path) && !response.headers.has(POLICY_HEADER)) {
        response.headers.set(POLICY_HEADER, SITE_POLICY);
    }
    if (isPrivateAddress(request.url)) {
        response.headers.set('Referrer-Policy', 'strict-origin');
    }
    if (!mayLeave(OutsideService.SearchEngines)) {
        response.headers.set('X-Robots-Tag', 'noindex');
    }
    if (readMode() !== ShopMode.Local && cameOverHttps(request)) {
        const policy = response.headers.get(POLICY_HEADER);
        response.headers.set(
            POLICY_HEADER,
            policy === null ? ONLY_HTTPS : `${policy}; ${ONLY_HTTPS}`,
        );
        response.headers.set('Strict-Transport-Security', HTTPS_PERIOD);
    }
    return response;
}
