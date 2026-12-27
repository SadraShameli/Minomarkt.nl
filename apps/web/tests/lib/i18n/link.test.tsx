import { withMessages } from '@minomarkt/web/tests/with-messages';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { ComponentProps } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { Link, mayLoadAhead } from '~/lib/i18n/link';

interface SeenLinkProps extends ComponentProps<'a'> {
    readonly prefetch?: boolean;
}

const { status } = vi.hoisted(() => ({ status: { pending: false } }));

vi.mock('next/link', () => ({
    useLinkStatus: () => ({ ...status }),
    default: ({ children, prefetch, ...props }: SeenLinkProps) => (
        <a {...props} data-prefetch={String(prefetch)}>
            {children}
        </a>
    ),
}));
vi.mock('next/navigation', () => ({
    permanentRedirect: vi.fn(),
    redirect: vi.fn(),
    useParams: () => ({}),
    usePathname: () => '/',
    useRouter: () => ({}),
}));

afterEach(() => {
    cleanup();
    status.pending = false;
});

function show(props: ComponentProps<typeof Link>) {
    render(withMessages('nl', <Link {...props}>Verder</Link>));
    return screen.getByText('Verder');
}

describe('a page is loaded ahead', () => {
    it.each([
        ['a pointer or finger', fireEvent.pointerEnter],
        ['the keyboard', fireEvent.focus],
    ])('only once %s reaches its link', (_name, reach) => {
        const link = show({ href: '/contact/' });
        expect(link.dataset.prefetch).toBe('false');
        reach(link);
        expect(link.dataset.prefetch).toBe('true');
    });

    it.each([
        ['is never loaded by its own choice', '/contact/', false, 'false'],
        ['belongs to one visitor', '/account/', undefined, 'undefined'],
    ])('not when it %s', (_name, href, prefetch, seen) => {
        const link = show({ href, prefetch });
        fireEvent.pointerEnter(link);
        expect(link.dataset.prefetch).toBe(seen);
    });
});

it('marks the page that is being left, until the next one is there', () => {
    const { dataset } = document.documentElement;
    const link = () =>
        withMessages('nl', <Link href="/product-category/pizza/">Pizza</Link>);
    const { rerender } = render(link());
    expect(dataset.leaving).toBeUndefined();
    status.pending = true;
    rerender(link());
    expect(dataset.leaving).toBe('');
    status.pending = false;
    rerender(link());
    expect(dataset.leaving).toBeUndefined();
});

it('keeps the handlers that a menu puts on a link', () => {
    const onFocus = vi.fn();
    const onPointerEnter = vi.fn();
    const link = show({ href: '/contact/', onFocus, onPointerEnter });
    fireEvent.focus(link);
    fireEvent.pointerEnter(link);
    expect(onFocus).toHaveBeenCalledOnce();
    expect(onPointerEnter).toHaveBeenCalledOnce();
});

it.each([
    ['/', true],
    ['/menu/', true],
    ['/tr/menu/', true],
    ['/product/kapsalon/#reviews', true],
    ['/cartoons/', true],
    ['/cart/', false],
    ['/winkelmandje/', false],
    ['/tr/cart/', false],
    ['/tr/sepet/', false],
    ['/afrekenen/', false],
    ['/account/bestellingen/', false],
    ['/mijn-gegevens/', false],
    ['/welkom/', false],
    ['/afmelden/?key=1', false],
    ['/kennisbank/?onderwerp=vlees', false],
    ['/?s=kip', false],
    ['/api/media/file/kaart.pdf', false],
    ['#gerechten', false],
    ['tel:+31200000000', false],
    ['https://maps.example.test/', false],
])('%s may be loaded ahead: %s', (href, wanted) => {
    expect(mayLoadAhead({ href })).toBe(wanted);
});

it('a page in a new tab is not loaded ahead', () => {
    expect(mayLoadAhead({ href: '/menu/', target: '_blank' })).toBe(false);
});
