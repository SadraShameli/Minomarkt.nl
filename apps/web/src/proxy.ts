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
import { ContentPlace } from '@minomarkt/shared/values/content-place';
import {
    DEFAULT_LOCALE,
    type Locale,
    localeOr,
} from '@minomarkt/shared/values/locale';
import { NextRequest, NextResponse } from 'next/server';

import { STAFF_SESSION } from '~/content/sign-in/cookies';
import { placeOf } from '~/content/sign-in/place';
import { answerFor, insideAddress, localPathOf } from '~/features/addresses';
import {
    isFile,
    isPlaceWithoutLanguage,
    isWithoutSlash,
} from '~/features/addresses/fixed-addresses';
import { headersOfPage } from '~/features/addresses/kept-pages';
import { keepWelcomeVisit } from '~/features/cart/welcome/keep-visit';
import { isPrivateAddress } from '~/features/measuring/private-address';
import {
    checkoutPolicy,
    isCheckout,
    NONCE_HEADER,
    POLICY_HEADER,
} from '~/lib/checkout-policy';
import { LOCALE_COOKIE, LOCALE_COOKIE_SECONDS } from '~/lib/i18n/locale-cookie';
import { LOCALE_HEADER } from '~/lib/i18n/locale-header';
import { isInsidePath } from '~/lib/inside-paths';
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

const ONLY_HTTPS = 'upgrade-insecure-requests';

const PREVIEW_PAGE = /^\/voorbeeld\/[^/]+\/[^/]+\/[^/]+\/?$/;

const SHOP_API: ReadonlySet<string> = new Set([
    'account',
    'afmelden',
    'cart',
    'human-check',
    'mail-events',
    'measuring',
    'menu',
    'orders',
    'print',
    'requests',
    'search',
    'webhooks',
]);

const ROBOTS = '/robots.txt';
const COLOUR_HINT = 'Sec-CH-Prefers-Color-Scheme';
const NO_CRAWLING = 'User-agent: *\nDisallow: /\n';

export const config = {
    matcher: '/((?!_next/static/|_next/image|api/media(?:/|$)|monitoring$).*)',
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

function showInside(
    { headers: given, locale, plain }: Asked,
    path: string,
    init: ResponseInit = {},
): NextResponse {
    const inside = insideAddress(
        path,
        plain.nextUrl.search,
        plain.cookies.has(STAFF_SESSION.name),
    );
    const headers = headersOfPage(given, inside.path, inside.search);
    const target = new URL(plain.url);
    target.search = inside.search;
    if (hasLanguage(path)) {
        target.pathname = insideLocalePath(inside.path, locale);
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
    headers,
    method,
    nextUrl: { searchParams },
}: NextRequest): string | undefined {
    if (!searchParams.has(STOP_MESSAGES)) {
        return undefined;
    }
    const isMailProgram = method === 'POST' && !headers.has('origin');
    return isMailProgram ? apiRoutes.stopMessages : routes.stopMessages;
}

function showAtHome(asked: Asked): NextResponse | null {
    const page =
        asked.path === routes.home ? pageShownAtHome(asked.plain) : undefined;
    return page === undefined ? null : showInside(asked, page);
}

function keptLocale({ cookies }: NextRequest): Locale {
    return localeOr(cookies.get(LOCALE_COOKIE)?.value, DEFAULT_LOCALE);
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
    const wanted = keptLocale(plain);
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

function readAsked(request: NextRequest): Asked {
    const { locale: named, pathname } = splitLocale(request.nextUrl.pathname);
    const path = decodePath(pathname) ?? MISSING_PAGE;
    const asksForPart = named === null && !hasLanguage(path);
    const locale = asksForPart
        ? localeOr(request.headers.get(LOCALE_HEADER), DEFAULT_LOCALE)
        : (named ?? DEFAULT_LOCALE);
    const headers = withoutOwnHeaders(request);
    headers.set(LOCALE_HEADER, locale);
    const plain = withoutLanguage(request, pathname);
    return { headers, locale, named, path, plain };
}

function isShopApi(path: string): boolean {
    const [, folder = ''] = path.split('/', 3).slice(1);
    return isUnder(path, folders.api) && SHOP_API.has(folder);
}

function showEditor(request: NextRequest, headers: Headers): NextResponse {
    const target = new URL(request.url);
    const { pathname } = request.nextUrl;
    target.pathname = `${folders.admin}${pathname === routes.home ? '' : pathname}`;
    const response = NextResponse.rewrite(target, { request: { headers } });
    for (const name of ['Accept-CH', 'Critical-CH', 'Vary']) {
        response.headers.set(name, COLOUR_HINT);
    }
    return response;
}

function answerEditor(request: NextRequest, asked: Asked): NextResponse {
    const { headers, path } = asked;
    if (path === ROBOTS) {
        return new NextResponse(NO_CRAWLING);
    }
    if (path === MISSING_PAGE || isShopApi(path)) {
        return new NextResponse(null, { status: 404 });
    }
    const isAsAsked =
        isUnder(path, folders.api) ||
        isUnder(path, folders.staff) ||
        PREVIEW_PAGE.test(path);
    return isAsAsked
        ? NextResponse.next({ request: { headers } })
        : showEditor(request, headers);
}

async function answer(
    request: NextRequest,
    asked: Asked,
): Promise<NextResponse> {
    const { headers, locale, named, path, plain } = asked;
    if (
        path === MISSING_PAGE ||
        isInsidePath(path) ||
        isUnder(path, folders.admin) ||
        PREVIEW_PAGE.test(path) ||
        (named !== null &&
            (!hasLanguage(path) || !isInOneLanguage(request.nextUrl.pathname)))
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
    if (keptLocale(plain) !== named) {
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
    const isEditor = placeOf(request.headers) === ContentPlace.Editor;
    const response = isEditor
        ? answerEditor(request, asked)
        : await answer(request, asked);
    if (!isEditor) {
        keepLanguage(asked, response);
        keepWelcomeVisit(asked.plain, response);
        if (hasLanguage(asked.path) && !response.headers.has(POLICY_HEADER)) {
            response.headers.set(POLICY_HEADER, SITE_POLICY);
        }
    }
    if (isPrivateAddress(request.url)) {
        response.headers.set('Referrer-Policy', 'strict-origin');
    }
    if (isEditor || !mayLeave(OutsideService.SearchEngines)) {
        response.headers.set('X-Robots-Tag', 'noindex');
    }
    if (readMode() !== ShopMode.Local && cameOverHttps(request)) {
        const policy = response.headers.get(POLICY_HEADER);
        response.headers.set(
            POLICY_HEADER,
            policy === null ? ONLY_HTTPS : `${policy}; ${ONLY_HTTPS}`,
        );
    }
    return response;
}
