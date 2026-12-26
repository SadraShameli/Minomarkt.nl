import { createHash, timingSafeEqual } from 'node:crypto';

import {
    mayLeave,
    OutsideService,
    readMode,
    ShopMode,
} from '@minomarkt/shared/mode';
import { type NextRequest, NextResponse } from 'next/server';

import { environment } from '~/environment';

const INTERNAL_PATH = '/internal';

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

const READING_METHODS: readonly string[] = ['GET', 'HEAD'];

const FILE_NAME = /\.[^/]+$/;

const HTTPS_HEADERS = {
    'Content-Security-Policy': 'upgrade-insecure-requests',
    'Strict-Transport-Security': 'max-age=15811200',
} as const;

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
    const given = request.headers.get('x-site-key');
    return (
        given !== null &&
        timingSafeEqual(hash(given), hash(environment.SITE_KEY))
    );
}

function needsSlash(request: NextRequest, path: string): boolean {
    return (
        READING_METHODS.includes(request.method) &&
        !path.endsWith('/') &&
        !FILE_NAME.test(path) &&
        !PATHS_WITHOUT_SLASH.some((parent) => isUnder(path, parent))
    );
}

function answer(request: NextRequest): NextResponse {
    const path = decodePath(request.nextUrl.pathname);
    if (path === undefined) {
        return new NextResponse(null, { status: 400 });
    }
    if (isUnder(path, INTERNAL_PATH) && !hasSiteKey(request)) {
        return new NextResponse(null, { status: 404 });
    }
    if (needsSlash(request, path)) {
        const target = new URL(request.url);
        target.pathname = `${target.pathname}/`;
        return NextResponse.redirect(target, 308);
    }
    return NextResponse.next();
}

export function proxy(request: NextRequest): NextResponse {
    const response = answer(request);
    if (!mayLeave(OutsideService.SearchEngines)) {
        response.headers.set('X-Robots-Tag', 'noindex');
    }
    if (readMode() !== ShopMode.Local && cameOverHttps(request)) {
        for (const [name, value] of Object.entries(HTTPS_HEADERS)) {
            response.headers.set(name, value);
        }
    }
    return response;
}
