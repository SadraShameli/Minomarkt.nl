import { withMessages } from '@minomarkt/web/tests/with-messages';
import { cleanup, render, renderHook, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import type * as Navigation from '~/lib/i18n/navigation';

const next = vi.hoisted(() => ({
    push: vi.fn(),
    replace: vi.fn(),
    redirect: vi.fn(),
}));

vi.mock('next/navigation', () => ({
    redirect: next.redirect,
    usePathname: () => '/tr/hesap/siparislerim/',
    useRouter: () => ({ push: next.push, replace: next.replace }),
}));

const { Link, redirect, usePathname, useRouter } = await vi.importActual<
    typeof Navigation
>('~/lib/i18n/navigation');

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

it('stays in the same document within the shop and within the checkout', () => {
    const { result } = renderHook(useRouter, { wrapper: inTurkish });
    const replace = vi.fn();
    const { origin } = window.location;
    for (const [page, goal, isWhole] of [
        ['/tr/sepet/', '/afrekenen/', true],
        ['/tr/odeme/', '/winkelmandje/', true],
        ['/tr/odeme/', '/afrekenen/betalen/7/', false],
        ['/tr/sepet/', '/afrekenen/bestelling-ontvangen/7/', false],
        ['/tr/sepet/', 'https://pay.example.test/afrekenen/', false],
    ] as const) {
        vi.clearAllMocks();
        vi.stubGlobal('location', {
            href: `${origin}${page}`,
            origin,
            pathname: page,
            replace,
        });
        result.current.replace(goal);
        expect(replace).toHaveBeenCalledTimes(isWhole ? 1 : 0);
        expect(next.replace).toHaveBeenCalledTimes(isWhole ? 0 : 1);
    }
    vi.unstubAllGlobals();
});

it('opens and redirects in the words of the language', () => {
    const { result } = renderHook(useRouter, { wrapper: inTurkish });
    result.current.push('/winkelmandje/', { scroll: false });
    expect(next.push).toHaveBeenCalledWith('/tr/sepet/', { scroll: false });
    expect(() =>
        redirect({ href: '/winkelmandje/', locale: 'pl' }),
    ).not.toThrow();
    expect(next.redirect).toHaveBeenCalledWith('/pl/koszyk/');
});
