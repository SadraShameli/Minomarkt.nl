import { withMessages } from '@minomarkt/web/tests/with-messages';
import { fireEvent, render, screen } from '@testing-library/react';
import { renderToString } from 'react-dom/server';
import { beforeAll, describe, expect, it, vi } from 'vitest';

import { HeaderBar } from '~/components/frame/header-bar';
import {
    type NavigationItem,
    PanelLayout,
} from '~/components/frame/navigation';

vi.mock('~/components/frame/phone-menu', () => ({ PhoneMenu: () => null }));
vi.mock('~/components/frame/language-picker', () => ({
    LanguagePicker: () => null,
}));
vi.mock('~/components/photo/photo', () => ({
    Photo: () => <i data-photo="" />,
}));

const photo = { address: '/invented.jpg', alternativeText: '', id: '1' };

const ITEMS: readonly NavigationItem[] = [
    {
        id: 'about',
        layout: PanelLayout.Shop,
        links: [
            { photo, title: 'Halal slager', url: '/halal-slager/' },
            { photo, title: 'Pakketpunt', url: '/pakketpunt/' },
        ],
        overview: 'Alles over ons',
        title: 'Over ons',
        url: '/over-ons/',
    },
    {
        id: 'contact',
        layout: PanelLayout.Shop,
        links: [],
        overview: '',
        title: 'Contact',
        url: '/contact/',
    },
];

const header = withMessages(
    'nl',
    <HeaderBar
        account="Inloggen"
        cartCount={null}
        contactUrl="/contact/"
        items={ITEMS}
        logo="Logo"
        search={<input aria-label="Zoek een gerecht" />}
        shopName="Verzonnen winkel"
    />,
);

beforeAll(() => {
    vi.stubGlobal('matchMedia', () => new EventTarget());
});

describe('the search of the header', () => {
    it('keeps what is typed before its field is there, once', async () => {
        render(header);
        fireEvent.click(screen.getByRole('button', { name: 'Zoeken' }));
        const early = screen.getByRole<HTMLInputElement>('searchbox', {
            name: 'Zoeken',
        });
        expect(document.activeElement).toBe(early);
        early.value = 'piz';
        const field = await screen.findByRole<HTMLInputElement>('textbox', {
            name: 'Zoek een gerecht',
        });
        expect(document.activeElement).toBe(field);
        expect(field.value).toBe('piz');
        fireEvent.click(screen.getByRole('button', { name: 'Zoeken' }));
        await vi.waitFor(() => {
            expect(field.isConnected).toBe(false);
        });
        fireEvent.click(screen.getByRole('button', { name: 'Zoeken' }));
        const again = await screen.findByRole<HTMLInputElement>('textbox', {
            name: 'Zoek een gerecht',
        });
        expect(again.value).toBe('');
    });
});

describe('the links of a closed panel', () => {
    it('are in the page that the server sends, hidden and without photos', () => {
        const page = new DOMParser().parseFromString(
            renderToString(header),
            'text/html',
        );
        const link = page.querySelector('a[href="/halal-slager/"]');
        expect(link?.closest('[hidden]')).not.toBeNull();
        expect(page.querySelector('a[href="/pakketpunt/"]')).not.toBeNull();
        expect(page.querySelector('[data-photo]')).toBeNull();
    });

    it('open with the photos, and close with Escape', async () => {
        render(header);
        expect(screen.queryByRole('link', { name: 'Pakketpunt' })).toBeNull();
        fireEvent.click(screen.getByRole('button', { name: 'Over ons' }));
        const link = await screen.findByRole('link', { name: 'Pakketpunt' });
        expect(document.querySelector('[data-photo]')).not.toBeNull();
        fireEvent.keyDown(link, { key: 'Escape' });
        await vi.waitFor(() => {
            expect(
                screen
                    .getByRole('button', { name: 'Over ons' })
                    .getAttribute('aria-expanded'),
            ).toBe('false');
        });
    });

    it('open from a link that gives its focus to the loaded menu', async () => {
        render(header);
        const still = screen.getByRole('button', { name: 'Over ons' });
        still.focus();
        fireEvent.keyDown(still, { key: 'ArrowDown' });
        await vi.waitFor(() => {
            expect(still.isConnected).toBe(false);
        });
        expect(document.activeElement).toBe(
            screen.getByRole('button', { name: 'Over ons' }),
        );
    });

    it('give the focus of a link without a panel back as well', async () => {
        render(header);
        const still = screen.getByRole('link', { name: 'Contact' });
        still.focus();
        fireEvent.click(screen.getByRole('button', { name: 'Over ons' }));
        await vi.waitFor(() => {
            expect(still.isConnected).toBe(false);
        });
        expect(document.activeElement).toBe(
            screen.getByRole('link', { name: 'Contact' }),
        );
    });

    it('stay the same link while a press is held', async () => {
        render(header);
        const still = screen.getByRole('button', { name: 'Over ons' });
        fireEvent.pointerDown(still);
        fireEvent.click(still);
        await new Promise((resolve) => {
            setTimeout(resolve, 50);
        });
        expect(still.isConnected).toBe(true);
        fireEvent.pointerUp(window);
        await vi.waitFor(() => {
            expect(still.isConnected).toBe(false);
        });
    });

    it('leave a press with a key held down to the browser', () => {
        render(header);
        const still = screen.getByRole('button', { name: 'Over ons' });
        fireEvent.click(still, { ctrlKey: true });
        expect(still.getAttribute('aria-expanded')).toBe('false');
    });
});
