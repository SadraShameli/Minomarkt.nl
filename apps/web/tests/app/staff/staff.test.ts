import { NextRequest } from 'next/server';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { GET as comeBack } from '~/app/staff/callback/route';
import { POST as leave } from '~/app/staff/leave/route';
import { GET as start } from '~/app/staff/start/route';
import { exchangeCode } from '~/content/sign-in/medusa-staff';

const { CMS, SITE, STAFF } = vi.hoisted(() => ({
    CMS: 'https://cms.example.test',
    SITE: 'https://shop.example.test',
    STAFF: 'https://staff.example.test',
}));

vi.mock('next/server', async (load) => ({
    ...(await load<object>()),
    connection: () => Promise.resolve(),
}));
vi.mock('~/environment', () => ({
    environment: {
        CMS_ADDRESS: CMS,
        DASHBOARD_ADDRESS: STAFF,
        SITE_ADDRESS: SITE,
    },
}));
vi.mock('~/content/sign-in/medusa-staff', () => ({ exchangeCode: vi.fn() }));

const HANDLE = 'h'.repeat(43);
const STATE = 's'.repeat(43);

function returnWith(query: string, cookie = STATE): NextRequest {
    return new NextRequest(`${SITE}/staff/callback${query}`, {
        headers: { cookie: `__Host-staff_state=${cookie}` },
    });
}

function startFrom(query = '') {
    return start(new NextRequest(`${SITE}/staff/start${query}`));
}

function leaveFrom(origin?: string): NextRequest {
    return new NextRequest(`${SITE}/staff/leave`, {
        headers: origin === undefined ? {} : { origin },
        method: 'POST',
    });
}

afterEach(() => {
    vi.resetAllMocks();
});

describe('start', () => {
    it('ties a new state to this browser for ten minutes', async () => {
        const response = await startFrom();
        const cookie = response.cookies.get('__Host-staff_state');
        expect(cookie).toMatchObject({
            httpOnly: true,
            maxAge: 600,
            path: '/',
            sameSite: 'lax',
            secure: true,
        });
        expect(cookie?.value).toMatch(/^[\w-]{43}\/$/);
        expect(response.headers.get('location')).toBe(
            `${STAFF}/app/inhoud/${cookie?.value.slice(0, 43)}~shop`,
        );
        expect(response.headers.get('cache-control')).toBe('no-store');
    });

    it('gives another state each time', async () => {
        const [first, second] = await Promise.all([startFrom(), startFrom()]);
        expect(first.headers.get('location')).not.toBe(
            second.headers.get('location'),
        );
    });

    it('keeps the page to come back to', async () => {
        const response = await startFrom('?return=/menu-tv/?thema=donker');
        const cookie = response.cookies.get('__Host-staff_state');
        expect(cookie?.value.slice(43)).toBe('/menu-tv/?thema=donker');
    });
});

describe('callback', () => {
    it('signs in for ten hours and forgets the state', async () => {
        vi.mocked(exchangeCode).mockResolvedValue(HANDLE);
        const response = await comeBack(
            returnWith(`?code=code&state=${STATE}`),
        );
        expect(exchangeCode).toHaveBeenCalledWith('code', STATE, 'shop');
        expect(response.status).toBe(303);
        expect(response.headers.get('location')).toBe(`${SITE}/`);
        expect(response.headers.get('referrer-policy')).toBe('no-referrer');
        expect(response.cookies.get('__Host-staff')).toMatchObject({
            httpOnly: true,
            maxAge: 36_000,
            path: '/',
            sameSite: 'lax',
            secure: true,
            value: HANDLE,
        });
        expect(response.cookies.get('__Host-staff_state')).toMatchObject({
            maxAge: 0,
            secure: true,
            value: '',
        });
    });

    it('goes back to the page of the site that asked', async () => {
        vi.mocked(exchangeCode).mockResolvedValue(HANDLE);
        const response = await comeBack(
            returnWith(
                `?code=code&state=${STATE}`,
                `${STATE}${encodeURIComponent('/menu-tv/?thema=donker')}`,
            ),
        );
        expect(response.headers.get('location')).toBe(
            `${SITE}/menu-tv/?thema=donker`,
        );
    });

    it.each([
        ['another browser', `?code=code&state=${STATE}`, 'x'.repeat(43)],
        ['no code', `?state=${STATE}`, STATE],
        ['no state', '?code=code', STATE],
        ['an empty state on both sides', '?code=code&state=', ''],
    ])('refuses %s without asking Medusa', async (_, query, cookie) => {
        const response = await comeBack(returnWith(query, cookie));
        expect(response.status).toBe(401);
        expect(response.cookies.get('__Host-staff')).toBeUndefined();
        expect(exchangeCode).not.toHaveBeenCalled();
    });

    it('refuses a code that was used or is too old', async () => {
        vi.mocked(exchangeCode).mockResolvedValue(null);
        const response = await comeBack(
            returnWith(`?code=code&state=${STATE}`),
        );
        expect(response.status).toBe(401);
        expect(response.cookies.get('__Host-staff')).toBeUndefined();
        await expect(response.text()).resolves.toContain(
            'Inloggen is niet gelukt',
        );
    });
});

describe('the page editor', () => {
    const atEditor = (path: string, cookie = '') =>
        new NextRequest(`${CMS}${path}`, {
            headers: { cookie, host: 'cms.example.test' },
        });

    it('asks the dashboard to send back to it', async () => {
        const response = await start(atEditor('/staff/start'));
        expect(response.headers.get('location')).toMatch(/~cms$/);
    });

    it('is where the way back ends', async () => {
        vi.mocked(exchangeCode).mockResolvedValue(HANDLE);
        const response = await comeBack(
            atEditor(
                `/staff/callback?code=code&state=${STATE}`,
                `__Host-staff_state=${STATE}`,
            ),
        );
        expect(exchangeCode).toHaveBeenCalledWith('code', STATE, 'cms');
        expect(response.headers.get('location')).toBe(`${CMS}/`);
    });
});

describe('leave', () => {
    it('ends the session of Payload and goes to the dashboard', () => {
        const response = leave(leaveFrom(SITE));
        expect(response.status).toBe(303);
        expect(response.headers.get('location')).toBe(`${STAFF}/app`);
        expect(response.cookies.get('__Host-staff')).toMatchObject({
            maxAge: 0,
            path: '/',
            secure: true,
            value: '',
        });
    });

    it.each([undefined, 'https://evil.example.test'])(
        'does nothing for the origin %s',
        (origin) => {
            const response = leave(leaveFrom(origin));
            expect(response.status).toBe(403);
            expect(response.cookies.get('__Host-staff')).toBeUndefined();
        },
    );
});
