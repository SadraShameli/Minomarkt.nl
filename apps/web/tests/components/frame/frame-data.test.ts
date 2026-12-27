import type * as React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const shop = vi.hoisted(() => ({
    readMenu: vi.fn(),
    readSettings: vi.fn(),
    readStatus: vi.fn(),
}));
const content = vi.hoisted(() => ({
    readGlobal: vi.fn(),
    readLogos: vi.fn(),
    readMenus: vi.fn(),
    readPageLinks: vi.fn(),
}));
const captureError = vi.hoisted(() => vi.fn());
const connection = vi.hoisted(() => vi.fn());

vi.mock('server-only', () => ({}));
vi.mock('react', async (load) => ({
    ...(await load<typeof React>()),
    cache: <Read>(read: Read) => read,
}));
vi.mock('next/navigation', () => ({ unstable_rethrow: () => undefined }));
vi.mock('next/server', () => ({ connection }));
vi.mock('@minomarkt/observability/logger', () => ({ captureError }));
vi.mock('~/server/shop', () => shop);
vi.mock('~/server/content/menus', () => content);
vi.mock('~/server/content/page-links', () => content);
vi.mock('~/server/content/quotes-and-logos', () => content);
vi.mock('~/server/content/site', () => content);
vi.mock('~/components/map/map-canvas', () => ({ MapCanvas: () => null }));
vi.mock('~/content/collections/menus', () => ({
    MenuPlace: { Footer: 'footer', Legal: 'legal', Main: 'main' },
}));
vi.mock('~/blocks/menu-book/sections', () => ({
    readMenuSections: () => Promise.resolve([]),
}));

const REFUSAL = { code: 'busy', values: {} };
const DELIVERY = 'https://delivery.example.test/';
const COMPANY = {
    address: {
        city: 'Voorbeeldstad',
        postcode: '1234 AB',
        street: 'Voorbeeldstraat 1',
    },
    logo: { address: '/logo.webp', alternativeText: '', id: '1' },
};

function settingsWith(deliveryUrl: string, enabled = true) {
    return {
        company: COMPANY,
        keys: { googleMapsPlaceId: 'place', googleMapsPlaceName: 'Voorbeeld' },
        ordering: { enabled },
        restaurant: { deliveryUrl },
    };
}

function itemTo(address: string) {
    return {
        children: [],
        link: { address, newTab: false, text: address },
        overviewText: '',
        showMenuSections: false,
        showPackages: false,
    };
}

function choicesWith(changed: object = {}) {
    return {
        logos: [{ id: '2' }, { id: '9' }, { id: '1' }],
        newsletterForm: true,
        newsletterText: 'Tekst',
        newsletterTitle: 'Titel',
        settings: { showLogo: true, showLogos: true, showSocials: true },
        ...changed,
    };
}

async function readFrame() {
    const data = await import('~/components/frame/frame-data');
    return data.readFrame();
}

beforeEach(() => {
    vi.resetModules();
    captureError.mockReset();
    connection.mockReset().mockResolvedValue(undefined);
    shop.readSettings.mockResolvedValue(settingsWith(DELIVERY));
    shop.readMenu.mockResolvedValue({
        categories: [],
        dishes: [],
        packages: [],
    });
    shop.readStatus.mockResolvedValue({
        now: '2027-01-13T12:00:00Z',
        otherDays: [],
        pickupHours: [{ weekday: 'monday' }],
    });
    content.readMenus.mockResolvedValue({
        footer: [itemTo('/pakketten/'), itemTo('')],
        legal: [itemTo('/privacybeleid/')],
        main: [itemTo('/producten/')],
    });
    content.readPageLinks.mockResolvedValue({
        contact: { address: '/bezoek/' },
    });
    content.readGlobal.mockResolvedValue(choicesWith());
    content.readLogos.mockResolvedValue(
        ['1', '2'].map((id) => ({ id, picture: { address: `/${id}.svg` } })),
    );
});

describe('readFrame', () => {
    it('joins the data of shop and content', async () => {
        const { bar, footer, header } = await readFrame();
        expect(bar).toEqual({ deliveryUrl: DELIVERY, isOrderingOn: true });
        expect(footer.links.map(({ address }) => address)).toEqual([
            '/pakketten/',
        ]);
        expect(footer.partners.map(({ id }) => id)).toEqual(['2', '1']);
        expect(footer.routeAddress).toContain('destination_place_id=place');
        expect(header.contactUrl).toBe('/bezoek/');
        expect(captureError).not.toHaveBeenCalled();
        expect(connection).not.toHaveBeenCalled();
    });

    it.each([
        ['the shop', () => shop.readMenu.mockResolvedValue(REFUSAL)],
        [
            'the content',
            () => content.readMenus.mockRejectedValue(new Error('no menus')),
        ],
    ])('is for this visit only when %s gave no answer', async (_, fail) => {
        fail();
        await readFrame();
        expect(connection).toHaveBeenCalledOnce();
    });

    it('links categories and packages to their own page', async () => {
        const position = { position: 0 };
        shop.readMenu.mockResolvedValue({
            categories: ['dranken', 'pizza'].map((address) => ({
                ...position,
                address,
                hiddenPlaces: [],
                id: address,
                name: address,
            })),
            dishes: [
                {
                    ...position,
                    categoryIds: ['dranken', 'pizza'],
                    hiddenFromList: false,
                    photo: null,
                },
            ],
            packages: [
                { ...position, address: 'duo', name: 'Duo', squarePhoto: null },
            ],
        });
        const pizza = itemTo('/categorie/pizza/');
        content.readMenus.mockResolvedValue({
            footer: [],
            legal: [],
            main: [
                {
                    ...itemTo('/producten/'),
                    children: [
                        { atBottom: false, link: pizza.link, photo: null },
                    ],
                    showPackages: true,
                },
            ],
        });
        const [item] = (await readFrame()).header.items;
        expect(item?.links.map(({ url }) => url)).toEqual([
            '/categorie/pizza/',
            '/pakketten/duo/',
            '/categorie/dranken/',
        ]);
    });

    it('follows the chosen pages', async () => {
        content.readPageLinks.mockResolvedValue({
            contact: { address: '/bezoek/' },
            menu: { address: '/kaart/' },
            order: { address: '/eten/' },
            shop: { address: '/toko/' },
        });
        expect((await readFrame()).pages).toEqual({
            contact: '/bezoek/',
            menu: '/kaart/',
            order: '/eten/',
            shop: '/toko/',
        });
    });

    it('calls instead of a contact page that is gone', async () => {
        content.readPageLinks.mockResolvedValue({
            order: { address: '/eten/' },
        });
        shop.readSettings.mockResolvedValue({
            ...settingsWith(DELIVERY),
            company: { ...COMPANY, phone: '0200001234' },
        });
        expect((await readFrame()).pages).toEqual({
            contact: 'tel:0200001234',
            menu: '/eten/',
            order: '/eten/',
            shop: null,
        });
    });

    it('takes the usual pages when the choices cannot be read', async () => {
        content.readPageLinks.mockRejectedValue(new Error('no links'));
        expect((await readFrame()).pages).toEqual({
            contact: '/contact/',
            menu: '/menu/',
            order: '/producten/',
            shop: '/winkel/',
        });
    });

    it('gives fixed links when the menus are missing', async () => {
        const fault = new Error('no menus');
        content.readMenus.mockRejectedValue(fault);
        const { footer, header } = await readFrame();
        const addresses = header.items.map(({ url }) => url);
        expect(addresses).toEqual(['/menu/', '/contact/']);
        expect(footer.links.map(({ address }) => address)).toEqual(addresses);
        expect(footer.legalLinks).toEqual([]);
        expect(captureError).toHaveBeenCalledWith(fault, { tag: 'frame' });
    });

    it('stands without settings, so without a logo', async () => {
        shop.readSettings.mockResolvedValue(REFUSAL);
        const { bar, footer, header } = await readFrame();
        expect(header.logo).toBeNull();
        expect(header.shopName).not.toBe('');
        expect(footer.routeAddress).toBeNull();
        expect(bar).toEqual({ deliveryUrl: '', isOrderingOn: true });
        expect(captureError).toHaveBeenCalledOnce();
    });

    it('leaves out the hours when they are not known', async () => {
        shop.readStatus.mockResolvedValue(REFUSAL);
        expect((await readFrame()).footer.hours).toBeNull();
    });

    it('has no Thuisbezorgd link when the owner gave none', async () => {
        shop.readSettings.mockResolvedValue(settingsWith('', false));
        expect((await readFrame()).bar).toEqual({
            deliveryUrl: '',
            isOrderingOn: false,
        });
    });

    it('shows its own large logo, or else the one of the header', async () => {
        const own = { address: '/rand.webp', alternativeText: '', id: '7' };
        content.readGlobal.mockResolvedValue(choicesWith({ largeLogo: own }));
        expect((await readFrame()).footer.largeLogo).toEqual(own);
        vi.resetModules();
        content.readGlobal.mockResolvedValue(choicesWith());
        expect((await readFrame()).footer.largeLogo).toEqual(COMPANY.logo);
    });

    it('follows the switches of the footer', async () => {
        content.readGlobal.mockResolvedValue(
            choicesWith({
                newsletterForm: false,
                settings: {
                    showLogo: false,
                    showLogos: false,
                    showSocials: false,
                },
            }),
        );
        const { footer } = await readFrame();
        expect(footer.newsletter).toBeNull();
        expect(footer.partners).toEqual([]);
        expect(footer.largeLogo).toBeNull();
        expect(footer.showsSocials).toBe(false);
    });
});
