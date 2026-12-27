import { withMessages } from '@minomarkt/web/tests/with-messages';
import { cleanup, render, renderHook, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import type * as Navigation from '~/lib/i18n/navigation';

const next = vi.hoisted(() => ({
    permanentRedirect: vi.fn(),
    push: vi.fn(),
    redirect: vi.fn(),
}));

vi.mock('next/navigation', () => ({
    permanentRedirect: next.permanentRedirect,
    redirect: next.redirect,
    usePathname: () => '/tr/hesap/siparislerim/',
    useRouter: () => ({ push: next.push }),
}));

const { Link, permanentRedirect, redirect, usePathname, useRouter } =
    await vi.importActual<typeof Navigation>('~/lib/i18n/navigation');

beforeEach(() => {
    vi.clearAllMocks();
});

afterEach(cleanup);

function inTurkish({ children }: { readonly children: ReactNode }) {
    return withMessages('tr', <>{children}</>);
}

it.each([
    ['/winkelmandje/', '/tr/sepet/'],
    ['/tr/sepet/', '/tr/sepet/'],
    ['/', '/tr'],
    ['/api/media/file/kaart.pdf', '/api/media/file/kaart.pdf'],
    ['tel:+31200000000', 'tel:+31200000000'],
    ['#gerechten', '#gerechten'],
])('a link to %s goes to %s', (address, goal) => {
    render(withMessages('tr', <Link href={address}>Verder</Link>));
    expect(screen.getByText('Verder').getAttribute('href')).toBe(goal);
});

it('tells the code the Dutch address of the page', () => {
    const { result } = renderHook(usePathname, { wrapper: inTurkish });
    expect(result.current).toBe('/account/bestellingen/');
});

it('opens and redirects in the words of the language', () => {
    const { result } = renderHook(useRouter, { wrapper: inTurkish });
    result.current.push('/winkelmandje/', { scroll: false });
    expect(next.push).toHaveBeenCalledWith('/tr/sepet/', { scroll: false });
    expect(() =>
        redirect({ href: '/winkelmandje/', locale: 'pl' }),
    ).not.toThrow();
    expect(next.redirect).toHaveBeenCalledWith('/pl/koszyk/');
    expect(() =>
        permanentRedirect({ href: '/winkelmandje/?a=1', locale: 'nl' }),
    ).not.toThrow();
    expect(next.permanentRedirect).toHaveBeenCalledWith('/winkelmandje/?a=1');
});
