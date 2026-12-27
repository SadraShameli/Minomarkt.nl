import { createHash, timingSafeEqual } from 'node:crypto';

import {
    mayLeave,
    OutsideService,
    readMode,
    ShopMode,
} from '@minomarkt/shared/mode';
import { type NextRequest, NextResponse } from 'next/server';

import { answerFor } from '~/features/addresses';
import { keepWelcomeVisit } from '~/features/cart/welcome/keep-visit';
import { isPrivateAddress } from '~/features/measuring/private-address';
import {
    checkoutPolicy,
    isCheckout,
    NONCE_HEADER,
    POLICY_HEADER,
} from '~/lib/checkout-policy';
import { visitorAddress } from '~/lib/visitor-address';

import { environment } from './environment';

const INTERNAL_PATH = '/internal';

const SITE_KEY_HEADER = 'x-site-key';
const VISITOR_HEADER = 'x-visitor-ip';
const OWN_HEADERS = [
    NONCE_HEADER,
    POLICY_HEADER,
    SITE_KEY_HEADER,
    VISITOR_HEADER,
] as const;

interface MachineAddress {
    readonly method: 'GET' | 'POST';
    readonly path: RegExp;
    readonly target?: string;
}

const MACHINE_ADDRESSES: readonly MachineAddress[] = [
    { method: 'POST', path: /^\/wp-json\/mollie\/v1\/webhook$/ },
    {
        method: 'POST',
        path: /^\/wp-json\/mino\/v1\/print\/connector\/(?:begin|claim|heartbeat|result)$/,
    },
    { method: 'GET', path: /^\/print\/receipt-(?:a4|thermal)\.css$/ },
    {
        method: 'POST',
        path: /^\/wp-json\/mino\/v1\/telegram\/webhook\/[^/]+$/,
    },
    { method: 'POST', path: /^\/wp-json\/mino\/v1\/newsletter\/brevo$/ },
    {
        method: 'POST',
        path: /^\/api\/mail-events$/,
        target: '/mail-events',
    },
];

const LINK_IN_MAIL = '/account/link/open';

const SHOWN_AT_HOME: readonly (readonly [string, string])[] = [
    ['mino_nieuwsbrief', '/nieuwsbrief/bevestigd/'],
    ['mino_auth', LINK_IN_MAIL],
    ['mino_email_link', LINK_IN_MAIL],
    ['mino_email_undo', LINK_IN_MAIL],
    ['mino_review_optout', '/afmelden/'],
    ['s', '/zoeken/'],
];

const STOP_LINK = 'mino_review_optout';
const STOP_AT_ONCE = '/api/afmelden';

const PATHS_WITHOUT_SLASH = [
    '/.well-known',
    '/_next',
    '/account/link/open',
    '/admin',
    '/api',
    INTERNAL_PATH,
    '/menu-bestanden',
    '/print',
    '/staff',
    '/wp-json',
] as const;

const READING_METHODS: ReadonlySet<string> = new Set(['GET', 'HEAD']);

const FILE_NAME = /\.[^/]+$/;

const ONLY_HTTPS = 'upgrade-insecure-requests';
const HTTPS_PERIOD = 'max-age=15811200';

export const config = {
    matcher: '/((?!_next/static/|_next/image|api/media(?:/|$)).*)',
};

function decodePath(path: string): string | undefined {
    try {
        return decodeURIComponent(path);
    } catch {
        return undefined;
    }
}

function isUnder(path: string, parent: string): boolean {
    return path === parent || path.startsWith(`${parent}/`);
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
        READING_METHODS.has(request.method) &&
        !path.endsWith('/') &&
        !FILE_NAME.test(path) &&
        !PATHS_WITHOUT_SLASH.some((parent) => isUnder(path, parent))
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
    const machine = MACHINE_ADDRESSES.find(
        (address) =>
            address.method === method && address.path.test(nextUrl.pathname),
    );
    if (machine === undefined) {
        return null;
    }
    const target = new URL(
        machine.target ?? nextUrl.pathname,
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

function pageShownAtHome({
    method,
    nextUrl: { searchParams },
}: NextRequest): string | undefined {
    if (READING_METHODS.has(method)) {
        return SHOWN_AT_HOME.find(([name]) => searchParams.has(name))?.[1];
    }
    return method === 'POST' && searchParams.has(STOP_LINK)
        ? STOP_AT_ONCE
        : undefined;
}

function showAtHome(
    request: NextRequest,
    headers: Headers,
): NextResponse | null {
    const page =
        request.nextUrl.pathname === '/' ? pageShownAtHome(request) : undefined;
    if (page === undefined) {
        return null;
    }
    const target = new URL(request.url);
    target.pathname = page;
    return NextResponse.rewrite(target, { request: { headers } });
}

function sendToSlash(request: NextRequest, path: string): NextResponse | null {
    if (!needsSlash(request, path)) {
        return null;
    }
    const target = new URL(request.url);
    target.pathname = `${target.pathname}/`;
    return NextResponse.redirect(target, 308);
}

function showPage(
    request: NextRequest,
    path: string,
    headers: Headers,
): NextResponse {
    if (!isCheckout(path)) {
        return NextResponse.next({ request: { headers } });
    }
    const nonce = Buffer.from(crypto.randomUUID()).toString('base64');
    const policy = checkoutPolicy({
        address: request.url,
        cookies: request.headers.get('cookie') ?? '',
        nonce,
    });
    const withNonce = new Headers(headers);
    withNonce.set(NONCE_HEADER, nonce);
    withNonce.set(POLICY_HEADER, policy);
    return NextResponse.next({
        headers: { [POLICY_HEADER]: policy },
        request: { headers: withNonce },
    });
}

async function answer(request: NextRequest): Promise<NextResponse> {
    const path = decodePath(request.nextUrl.pathname);
    if (path === undefined) {
        return new NextResponse(null, { status: 400 });
    }
    if (isUnder(path, INTERNAL_PATH) && !hasSiteKey(request)) {
        return new NextResponse(null, { status: 404 });
    }
    const headers = withoutOwnHeaders(request);
    return (
        passToMedusa(request, headers) ??
        showAtHome(request, headers) ??
        (await answerFor(request, headers)) ??
        sendToSlash(request, path) ??
        showPage(request, path, headers)
    );
}

export async function proxy(request: NextRequest): Promise<NextResponse> {
    const response = await answer(request);
    keepWelcomeVisit(request, response);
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
