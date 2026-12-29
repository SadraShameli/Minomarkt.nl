import { Weekday } from '@minomarkt/shared/values/order';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { GET } from '~/app/llms.txt/route';

const { readers, SITE } = vi.hoisted(() => ({
    readers: {
        readArticles: vi.fn(),
        readMenu: vi.fn(),
        readPageLinks: vi.fn(),
        readPages: vi.fn(),
        readSettings: vi.fn(),
    },
    SITE: 'https://shop.example.test',
}));

vi.mock('next/server', () => ({ connection: () => Promise.resolve() }));
vi.mock('~/environment', () => ({ environment: { SITE_ADDRESS: SITE } }));
vi.mock('~/server/content/articles', () => ({
    readArticles: readers.readArticles,
}));
vi.mock('~/server/content/page-links', () => ({
    readPageLinks: readers.readPageLinks,
}));
vi.mock('~/server/content/page-list', () => ({
    readPages: readers.readPages,
}));
vi.mock('~/server/shop', () => ({
    readMenu: readers.readMenu,
    readSettings: readers.readSettings,
}));

const days = Object.values(Weekday).map((day) => ({
    closed: false,
    closes: '21:00',
    day,
    opens: '12:00',
}));

function hoursOf(shown: readonly object[]) {
    const store = days.map((hours) => ({
        ...hours,
        closes: '19:00',
        opens: '09:00',
    }));
    return {
        groups: [
            { days: store, isPickup: false, name: 'Winkel' },
            { days: shown, isPickup: true, name: 'Afhalen' },
        ],
    };
}

const settings = {
    company: {
        address: {
            city: 'Voorbeeldstad',
            locality: 'winkelcentrum Voorbeeld',
            postcode: '1234 AB',
            street: 'Voorbeeldstraat 1',
        },
        phone: '0200001234',
    },
    hours: hoursOf(days),
    ordering: {
        payMethods: ['ideal', 'creditcard'],
        waysToPay: ['online', 'cash'],
    },
    pickup: { daysAhead: 7, leadMinutes: 30, slotMinutes: 15 },
    restaurant: { deliveryUrl: 'https://delivery.example.test/shop' },
};

function article(number: number) {
    return {
        address: `/kennisbank/artikel-${number}/`,
        isOutOfGoogle: false,
        summary: `Kort\n ${number}`,
        title: `Artikel ${number}`,
    };
}

beforeEach(() => {
    readers.readArticles.mockResolvedValue([article(1)]);
    readers.readMenu.mockResolvedValue({
        categories: [
            {
                address: 'kapsalon',
                id: 'c1',
                name: 'Kapsalon',
                text: 'Patat met\n<a href="/categorie/doner/">vlees</a>.',
            },
            { address: 'leeg', id: 'c2', name: 'Leeg', text: '' },
        ],
        dishes: [{ categoryIds: ['c1'] }],
    });
    readers.readPageLinks.mockResolvedValue({
        articles: { address: '/kennisbank/', id: '1', name: 'Kennisbank' },
        menu: { address: '/menu/', id: '2', name: 'Menu' },
        butcher: { address: '/halal-slager/', id: '3', name: 'Halal slager' },
        order: null,
        shop: { address: '/winkel/', id: '4', name: 'Winkel' },
    });
    readers.readPages.mockResolvedValue([]);
    readers.readSettings.mockResolvedValue(settings);
});

describe('the text for AI services', () => {
    it('has every heading and fact of today, in its order', async () => {
        const response = await GET();
        expect(response.headers.get('x-robots-tag')).toBe('noindex');
        expect(response.headers.get('content-type')).toBe(
            'text/plain; charset=utf-8',
        );
        const place =
            'inkelcentrum Voorbeeld, Voorbeeldstraat 1, 1234 AB Voorbeeldstad';
        expect(await response.text()).toBe(
            [
                '# Mino Grill & Pizza',
                '',
                '> Halal grill en winkel voor Turkse en Perzische boodschappen in winkelcentrum Voorbeeld, Voorbeeldstad. Pizza’s, döner, kapsalons, schotels en salades om online te bestellen en af te halen.',
                '',
                '## Praktisch',
                '',
                `- Adres: W${place}`,
                '- Telefoon: 020 000 1234',
                '- Eten afhalen: Dagelijks van 12:00 tot 21:00',
                '- Bestellen: Je kiest bij het afrekenen een afhaalmoment in blokken van 15 minuten, op zijn vroegst 30 minuten na je bestelling en tot 7 dagen vooruit.',
                '- Betalen: Met iDEAL of Wero, met kaart, of contant bij het ophalen',
                '- Parkeren: Parkeren is gratis bij winkelcentrum Voorbeeld.',
                `- Bezorgen: Mino Grill & Pizza bezorgt niet zelf. Je bestelt online en haalt je eten op in w${place}. Liever laten bezorgen? Kijk dan op Thuisbezorgd of jouw adres in het bezorggebied ligt.`,
                '',
                '## Mino Markt',
                '',
                '- Openingstijden: Dagelijks van 09:00 tot 19:00',
                `- [Winkel](${SITE}/winkel/)`,
                `- [Halal slager](${SITE}/halal-slager/)`,
                '',
                '## Menu',
                '',
                `- [Volledig menu met prijzen](${SITE}/menu/)`,
                `- [Kapsalon](${SITE}/categorie/kapsalon/): Patat met vlees.`,
                '',
                '## Kennisbank',
                '',
                `- [Artikel 1](${SITE}/kennisbank/artikel-1/): Kort 1`,
                '',
                '## Andere talen',
                '',
                'Elke pagina is er ook in deze talen, met een eigen adres in die taal.',
                '',
                `- [English](${SITE}/en)`,
                `- [Deutsch](${SITE}/de)`,
                `- [Türkçe](${SITE}/tr)`,
                `- [العربية](${SITE}/ar)`,
                `- [فارسی](${SITE}/fa)`,
                `- [Polski](${SITE}/pl)`,
                `- [Українська](${SITE}/uk)`,
                '',
            ].join('\n'),
        );
    });

    it('names open days only when the hours differ', async () => {
        readers.readSettings.mockResolvedValue({
            ...settings,
            hours: hoursOf(
                days.map((hours) =>
                    [Weekday.Saturday, Weekday.Sunday].some(
                        (open) => open === hours.day,
                    )
                        ? hours
                        : { ...hours, closed: true, closes: null, opens: null },
                ),
            ),
        });
        const text = await (await GET()).text();
        expect(text).toContain(
            '- Eten afhalen: Zaterdag van 12:00 tot 21:00, zondag van 12:00 tot 21:00\n',
        );
    });

    it('has at most 50 articles, and no heading without them', async () => {
        readers.readArticles.mockResolvedValue(
            Array.from({ length: 60 }, (_, index) => article(index)),
        );
        expect((await (await GET()).text()).match(/\/artikel-/g)).toHaveLength(
            50,
        );
        readers.readArticles.mockResolvedValue([]);
        expect(await (await GET()).text()).not.toContain('## Kennisbank');
    });

    it('names nothing that the owner keeps out of Google', async () => {
        readers.readArticles.mockResolvedValue([
            article(1),
            { ...article(2), isOutOfGoogle: true },
        ]);
        readers.readPages.mockResolvedValue([
            { address: '/menu/', isOutOfGoogle: true },
            { address: '/halal-slager/', isOutOfGoogle: true },
        ]);
        const text = await (await GET()).text();
        expect(text).not.toContain('/artikel-2/');
        expect(text).not.toContain('/halal-slager/');
        expect(text).toContain(
            `- [Volledig menu met prijzen](${SITE}/producten/)`,
        );
    });

    it('gives no half text when the shop does not answer', async () => {
        readers.readMenu.mockResolvedValue({ code: 'busy', values: {} });
        expect((await GET()).status).toBe(503);
    });
});
