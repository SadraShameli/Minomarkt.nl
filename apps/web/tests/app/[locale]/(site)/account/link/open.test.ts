import { ProblemCode } from '@minomarkt/shared/problems';
import { LinkKind } from '@minomarkt/shared/values/people';
import { NextRequest } from 'next/server';
import { beforeEach, expect, it, vi } from 'vitest';

import { GET } from '~/app/[locale]/(site)/account/link/open/route';

const { SITE, clearLinkCode, lookAtLink, readLocale, writeLinkCode } =
    vi.hoisted(() => ({
        SITE: 'https://shop.example.test',
        clearLinkCode: vi.fn(),
        lookAtLink: vi.fn(),
        readLocale: vi.fn(),
        writeLinkCode: vi.fn(),
    }));

vi.mock('next-intl/server', () => ({ getLocale: readLocale }));
vi.mock('~/environment', () => ({ environment: { SITE_ADDRESS: SITE } }));
vi.mock('~/features/account/link/link-cookie', () => ({
    clearLinkCode,
    writeLinkCode,
}));
vi.mock('~/server/shop', () => ({ lookAtLink }));

function open(query: string) {
    return GET(
        new NextRequest(`http://web.internal:3000/account/link/open?${query}`),
    );
}

beforeEach(() => {
    vi.resetAllMocks();
    readLocale.mockResolvedValue('nl');
});

it('moves the code out of the address', async () => {
    const response = await open('inloggen=invented-code');
    expect(response.status).toBe(303);
    expect(response.headers.get('location')).toBe(
        `${SITE}/account/link/?soort=inloggen`,
    );
    expect(response.headers.get('cache-control')).toBe('no-store');
    expect(response.headers.get('referrer-policy')).toBe('no-referrer');
    expect(writeLinkCode).toHaveBeenCalledExactlyOnceWith('invented-code');
    expect(lookAtLink).not.toHaveBeenCalled();
});

it.each([
    [{ kind: LinkKind.SetPassword }, '/account/wachtwoord-vergeten/'],
    [{ kind: LinkKind.Privacy }, '/account/link/'],
    [{ code: ProblemCode.LinkExpired, values: {} }, '/account/link/'],
])('sends a new kind of link on: %o', async (link, page) => {
    lookAtLink.mockResolvedValue(link);
    const response = await open('code=invented-code');
    expect(response.headers.get('location')).toBe(`${SITE}${page}`);
});

it('forgets an older code when there is none', async () => {
    const response = await open('');
    expect(response.headers.get('location')).toBe(`${SITE}/account/link/`);
    expect(clearLinkCode).toHaveBeenCalledOnce();
});

it('stays in the language of the mail', async () => {
    readLocale.mockResolvedValueOnce('tr');
    const response = await open('inloggen=invented-code');
    expect(response.headers.get('location')).toBe(
        `${SITE}/tr/hesap/baglanti/?soort=inloggen`,
    );
});
