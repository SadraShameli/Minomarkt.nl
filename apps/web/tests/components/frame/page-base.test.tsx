import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const EMPTY = {
    account: null,
    cartCount: null,
    consent: null,
    early: null,
    menuSections: null,
    messagesFromCart: null,
    newsletterForm: null,
    orderWindow: null,
    providers: [],
    search: null,
};

vi.mock('~/app/globals.css', () => ({}));
vi.mock('~/features/error-reports', () => ({ ReportSettings: () => null }));

async function renderPage(slots: object, nonce?: string): Promise<string> {
    vi.doMock('~/app/(site)/slots', () => ({
        SLOTS: { ...EMPTY, ...slots },
    }));
    const { PageBase } = await import('~/components/frame/page-base');
    return renderToStaticMarkup(
        <PageBase nonce={nonce}>
            <script src="/later.js" />
            <main>Pizza</main>
        </PageBase>,
    );
}

function around(name: string) {
    return function Around({ children }: { children: ReactNode }) {
        return <div data-around={name}>{children}</div>;
    };
}

beforeEach(() => {
    vi.resetModules();
});

describe('PageBase', () => {
    it('gives a working page when every place is empty', async () => {
        const page = await renderPage({});
        expect(page).toContain('lang="nl"');
        expect(page).toContain('<main>Pizza</main>');
    });

    it('keeps early presses before any other script runs', async () => {
        const page = await renderPage({});
        expect(page.indexOf('<script')).toBeLessThan(page.indexOf('</head>'));
        expect(page).toMatch(/<div[^>]*hidden=""[^>]*id="missing-part"/);
    });

    it('puts the early script before every other script', async () => {
        const page = await renderPage({
            early: () => <script id="early" />,
        });
        expect(page.indexOf('<script')).toBe(
            page.indexOf('<script id="early"'),
        );
        expect(page.indexOf('id="early"')).toBeLessThan(
            page.indexOf('</head>'),
        );
    });

    it('gives its scripts the nonce of the checkout, and none elsewhere', async () => {
        const Early = ({ nonce }: { nonce?: string }) => (
            <script id="early" nonce={nonce} />
        );
        const inCheckout = await renderPage({ early: Early }, 'invented');
        const [head = ''] = inCheckout.split('</head>');
        const scripts = head.match(/<script[^>]*>/g) ?? [];
        expect(scripts).toHaveLength(2);
        for (const script of scripts) {
            expect(script).toContain('nonce="invented"');
        }
        vi.resetModules();
        expect(await renderPage({ early: Early })).not.toContain('nonce');
    });

    it('puts the providers around the page and its extra pieces', async () => {
        const page = await renderPage({
            consent: () => <p>Cookies</p>,
            messagesFromCart: () => <p>Mandje</p>,
            providers: [around('visitor'), around('cart')],
        });
        const [visitor, cart, main, messages, consent] = [
            'data-around="visitor"',
            'data-around="cart"',
            '<main>',
            'Mandje',
            'Cookies',
        ].map((part) => page.indexOf(part));
        const order = [visitor, cart, main, messages, consent];
        expect(order).not.toContain(-1);
        expect(order).toEqual(
            order.toSorted((one = 0, other = 0) => one - other),
        );
        expect(page).toMatch(/Cookies<\/p><\/div><\/div>/);
    });
});
