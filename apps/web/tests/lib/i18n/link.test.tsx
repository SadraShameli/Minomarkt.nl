import { withMessages } from '@minomarkt/web/tests/with-messages';
import {
    act,
    cleanup,
    fireEvent,
    render,
    screen,
} from '@testing-library/react';
import type { ComponentProps } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { Link, mayLoadAhead } from '~/lib/i18n/link';

interface SeenLinkProps extends ComponentProps<'a'> {
    readonly onNavigate?: (event: { preventDefault: () => void }) => void;
    readonly prefetch?: boolean;
    readonly replace?: boolean;
    readonly scroll?: boolean;
}

const REST_MS = 80;

const { router } = vi.hoisted(() => ({
    router: { push: vi.fn(), replace: vi.fn() },
}));

vi.mock('next/link', () => ({
    default: ({
        children,
        href,
        onClick,
        onNavigate,
        prefetch,
        replace: _replace,
        scroll: _scroll,
        ...props
    }: SeenLinkProps) => (
        <a
            {...props}
            data-prefetch={String(prefetch)}
            href={href}
            onClick={(event) => {
                onClick?.(event);
                onNavigate?.({ preventDefault: () => event.preventDefault() });
            }}
        >
            {children}
        </a>
    ),
}));
vi.mock('next/navigation', () => ({
    redirect: vi.fn(),
    useParams: () => ({}),
    usePathname: () => '/',
    useRouter: () => router,
}));

beforeEach(() => {
    vi.useFakeTimers();
});

afterEach(() => {
    cleanup();
    vi.useRealTimers();
    vi.clearAllMocks();
});

function pass(milliseconds: number): void {
    act(() => {
        vi.advanceTimersByTime(milliseconds);
    });
}

function show(props: ComponentProps<typeof Link>) {
    render(withMessages('nl', <Link {...props}>Verder</Link>));
    return screen.getByText('Verder');
}

describe('a page is loaded ahead', () => {
    it.each([
        ['a pointer', fireEvent.pointerEnter, fireEvent.pointerLeave],
        ['the keyboard', fireEvent.focus, fireEvent.blur],
    ])('only once %s rests on its link', (_name, reach, leave) => {
        const link = show({ href: '/contact/' });
        reach(link);
        pass(REST_MS - 1);
        leave(link);
        pass(REST_MS);
        expect(link.dataset.prefetch).toBe('false');
        reach(link);
        pass(REST_MS);
        expect(link.dataset.prefetch).toBe('true');
        leave(link);
        expect(link.dataset.prefetch).toBe('false');
    });

    it('not when its link never wants it', () => {
        const link = show({ href: '/contact/', prefetch: false });
        fireEvent.pointerEnter(link);
        pass(REST_MS);
        expect(link.dataset.prefetch).toBe('false');
    });

    it('as its waiting look only when it belongs to one visitor', () => {
        const link = show({ href: '/account/' });
        expect(link.dataset.prefetch).toBe('false');
        fireEvent.pointerEnter(link);
        pass(REST_MS);
        expect(link.dataset.prefetch).toBe('null');
    });
});

describe('a press on a link', () => {
    it.each([
        ['push', false, true],
        ['replace', true, false],
    ] as const)('goes on with %s', (way, replace, scroll) => {
        fireEvent.click(show({ href: '/contact/', replace, scroll }));
        expect(router[way]).toHaveBeenCalledExactlyOnceWith('/contact/', {
            scroll,
        });
    });

    it.each([
        ['from the shop to the checkout', '/winkelmandje/', '/afrekenen/'],
        ['in another language', '/tr/sepet/', '/tr/odeme/'],
        ['from the checkout to the shop', '/afrekenen/', '/menu/'],
        ['from paying to the cart', '/afrekenen/betalen/7/', '/winkelmandje/'],
    ])('opens one whole page %s', (_, page, href) => {
        const assign = vi.fn();
        const { origin } = window.location;
        vi.stubGlobal('location', {
            assign,
            href: `${origin}${page}`,
            origin,
            pathname: page,
        });
        const link = show({ href });
        fireEvent.pointerEnter(link);
        pass(REST_MS);
        expect(link.dataset.prefetch).toBe('false');
        fireEvent.click(link);
        expect(assign).toHaveBeenCalledExactlyOnceWith(
            link.getAttribute('href'),
        );
        expect(router.push).not.toHaveBeenCalled();
        vi.unstubAllGlobals();
    });

    it('goes nowhere when a list moves by itself', () => {
        const link = show({
            href: '/producten/?pagina=2',
            onNavigate: (event) => event.preventDefault(),
        });
        expect(fireEvent.click(link)).toBe(false);
        expect(router.push).not.toHaveBeenCalled();
    });
});

it('keeps the handlers that a menu puts on a link', () => {
    const handlers = {
        onBlur: vi.fn(),
        onClick: vi.fn(),
        onFocus: vi.fn(),
        onPointerEnter: vi.fn(),
        onPointerLeave: vi.fn(),
    };
    const link = show({ href: '/contact/', ...handlers });
    fireEvent.pointerEnter(link);
    fireEvent.focus(link);
    fireEvent.click(link);
    fireEvent.blur(link);
    fireEvent.pointerLeave(link);
    for (const handler of Object.values(handlers)) {
        expect(handler).toHaveBeenCalledOnce();
    }
});

it.each([
    ['/', true],
    ['/menu/', true],
    ['/tr/menu/', true],
    ['/gerecht/kapsalon/#reviews', true],
    ['/cartoons/', true],
    ['/winkelmandje/', false],
    ['/tr/sepet/', false],
    ['/afrekenen/', false],
    ['/account/bestellingen/', false],
    ['/mijn-gegevens/', false],
    ['/welkom/', false],
    ['/afmelden/?code=1', false],
    ['/kennisbank/?onderwerp=vlees', false],
    ['/?utm_source=qr', false],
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
