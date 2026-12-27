import type * as NextIntl from 'next-intl';
import type { ComponentProps, ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';

import { PageBase } from '~/components/frame/page-base';

interface Around {
    readonly children: ReactNode;
}

interface Script {
    readonly nonce?: string;
}

vi.mock('~/app/globals.css', () => ({}));
vi.mock('next-intl', async (load) => {
    const actual = await load<typeof NextIntl>();
    const { NextIntlClientProvider: Provider } = actual;
    return {
        ...actual,
        NextIntlClientProvider: (
            given: Omit<ComponentProps<typeof Provider>, 'locale'>,
        ) => <Provider {...given} locale="nl" />,
    };
});
vi.mock('nuqs/adapters/next/app', () => ({
    NuqsAdapter: ({ children }: Around) => children,
}));
vi.mock('~/features/cart', () => ({
    CartProvider: ({ children }: Around) => (
        <div data-around="cart">{children}</div>
    ),
}));
vi.mock('~/features/cart/cart-messages-place', () => ({
    CartMessagesPlace: () => <p>Mandje</p>,
}));
vi.mock('~/features/consent/consent-place', () => ({
    ConsentPlace: () => <p>Cookies</p>,
}));
vi.mock('~/features/measuring/early-script', () => ({
    EarlyScript: ({ nonce }: Script) => <script id="early" nonce={nonce} />,
}));
vi.mock('~/features/menu/visitor-place', () => ({
    VisitorPlace: ({ children }: Around) => (
        <div data-around="visitor">{children}</div>
    ),
}));

async function renderPage(nonce?: string): Promise<string> {
    return renderToStaticMarkup(
        await PageBase({
            children: (
                <>
                    <script defer src="/later.js" />
                    <main>Pizza</main>
                </>
            ),
            nonce,
        }),
    );
}

describe('PageBase', () => {
    it('speaks Dutch and says when a part is missing', async () => {
        const page = await renderPage();
        expect(page).toContain('dir="ltr"');
        expect(page).toContain('lang="nl"');
        expect(page).toMatch(/<div[^>]*hidden=""[^>]*id="missing-part"/);
    });

    it('puts the early script before every other script', async () => {
        const page = await renderPage();
        expect(page.indexOf('<script')).toBe(
            page.indexOf('<script id="early"'),
        );
        expect(page.indexOf('id="early"')).toBeLessThan(
            page.indexOf('</head>'),
        );
    });

    it('gives its scripts the nonce of the checkout, and none elsewhere', async () => {
        const [head = ''] = (await renderPage('invented')).split('</head>', 1);
        const scripts = head.match(/<script[^>]*>/g) ?? [];
        expect(scripts).toHaveLength(2);
        for (const script of scripts) {
            expect(script).toContain('nonce="invented"');
        }
        expect(await renderPage()).not.toContain(' nonce="');
    });

    it('puts the providers around the page and its extra pieces', async () => {
        const page = await renderPage();
        const order = [
            'data-around="visitor"',
            'data-around="cart"',
            '<main>',
            'Mandje',
            'Cookies',
        ].map((part) => page.indexOf(part));
        expect(order).not.toContain(-1);
        expect(order).toEqual(order.toSorted((one, other) => one - other));
        expect(page).toMatch(/Cookies<\/p><\/div><\/div>/);
    });
});
