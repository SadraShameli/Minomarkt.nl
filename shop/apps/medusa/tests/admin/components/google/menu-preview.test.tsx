import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
    fireEvent,
    render,
    screen,
    waitFor,
    within,
} from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { GoogleMenuPreview } from '../../../../src/admin/components/google/menu-preview.tsx';

const ask = vi.fn();

function part(name: string, units: string, cents: number, description = '') {
    return {
        attributes: {
            dietaryRestriction: ['VEGETARIAN'],
            price: {
                currencyCode: 'EUR',
                nanos: cents * 10_000_000,
                units,
            },
        },
        labels: [{ description, displayName: name, languageCode: 'nl' }],
    };
}

const MENU = {
    labels: [{ description: '', displayName: 'Menu', languageCode: 'nl' }],
    sections: [
        {
            items: [
                {
                    ...part('Pizza Zon (Klein)', '9', 50, 'Kaas en tomaat'),
                    options: [part('Pizza Zon (Groot)', '12', 5)],
                },
                part('Pizza Maan', '11', 0),
            ],
            labels: [
                {
                    description: 'Uit de oven',
                    displayName: "Pizza's",
                    languageCode: 'nl',
                },
            ],
        },
    ],
    sourceUrl: 'https://example.test/menu/',
};

function show(): void {
    render(
        <QueryClientProvider
            client={
                new QueryClient({
                    defaultOptions: { queries: { retry: false } },
                })
            }
        >
            <GoogleMenuPreview />
        </QueryClientProvider>,
    );
}

function press(name: string): void {
    fireEvent.click(screen.getByRole('button', { name }));
}

beforeEach(() => {
    vi.resetAllMocks();
    vi.stubGlobal('fetch', ask);
});

afterEach(() => {
    vi.unstubAllGlobals();
});

describe('the preview of the menu for Google', () => {
    it('is made only when the owner asks for it', async () => {
        ask.mockImplementation(async () =>
            Response.json({ menu: MENU, text: 'Voorbeeld.' }),
        );
        show();
        expect(ask).not.toHaveBeenCalled();
        press('menu.show');
        expect(await screen.findByText('Voorbeeld.')).toBeTruthy();
        expect(ask).toHaveBeenCalledExactlyOnceWith(
            '/admin/shop/google/menu',
            expect.objectContaining({ method: 'GET' }),
        );
        press('menu.again');
        await waitFor(() => expect(ask).toHaveBeenCalledTimes(2));
    });

    it('shows sections, dishes, choices and prices', async () => {
        ask.mockResolvedValueOnce(
            Response.json({ menu: MENU, text: 'Voorbeeld.' }),
        );
        show();
        press('menu.show');
        const section = within(
            await screen.findByRole('region', { name: "Pizza's" }),
        );
        for (const text of [
            'Uit de oven',
            'Pizza Zon (Klein)',
            'Kaas en tomaat',
            'Pizza Zon (Groot)',
            'Pizza Maan',
            /9,50/,
            /12,05/,
            /11,00/,
        ]) {
            expect(section.getByText(text)).toBeTruthy();
        }
        expect(section.getAllByRole('listitem')).toHaveLength(2);
        expect(section.getAllByText('diets.VEGETARIAN')).toHaveLength(2);
        expect(screen.getByText('menu.choices')).toBeTruthy();
    });

    it('says why the menu cannot be made', async () => {
        const text = 'Pizza Zon heeft geen vaste prijs voor Google.';
        ask.mockResolvedValueOnce(Response.json({ menu: null, text }));
        show();
        press('menu.show');
        expect(await screen.findByText(text)).toBeTruthy();
        expect(screen.queryByRole('region')).toBeNull();
        expect(screen.queryByText('menu.choices')).toBeNull();
    });

    it('says that the shop gives no answer', async () => {
        ask.mockResolvedValueOnce(Response.json({}, { status: 500 }));
        show();
        press('menu.show');
        expect(await screen.findByText('menu.failed')).toBeTruthy();
    });
});
