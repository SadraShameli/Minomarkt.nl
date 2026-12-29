import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { GoogleMap } from '~/blocks/google-map/google-map';
import { BlockPlace } from '~/views/types';

import { blockOf, NO_SEARCH, openPage, textOf } from '../views/page';

type Switches = Readonly<Record<string, boolean>>;

const { readSettings } = vi.hoisted(() => ({ readSettings: vi.fn() }));

vi.mock('~/components/map/shop-map', () => ({
    ShopMap: ({ isStore }: { readonly isStore: boolean }) => (
        <p>{isStore ? 'De kaart van de winkel' : 'De kaart'}</p>
    ),
}));
vi.mock('~/components/page/opening-hours', () => ({
    OpeningHours: ({
        pickupHours,
        shopHours,
    }: Record<'pickupHours' | 'shopHours', { opens: string }[]>) => (
        <p>{`Tijden ${pickupHours[0]?.opens} ${shopHours[0]?.opens}`}</p>
    ),
}));
vi.mock('~/server/content/page-links', () => ({
    isStorePage: (id: string) => id === 'butcher',
    readPageLinks: vi.fn(),
}));
vi.mock('~/server/shop', () => ({ readSettings }));

function group(isPickup: boolean, opens: string) {
    const day = { closed: false, closes: '21:00', day: 'monday', opens };
    return { days: [day], isPickup, name: 'Verzonnen' };
}

const SETTINGS = {
    company: {
        address: {
            city: 'Voorbeeldstad',
            postcode: '1234 AB',
            street: 'Voorbeeldstraat 1',
        },
        email: 'winkel@example.test',
        kvk: '',
        phone: '0200001234',
        vat: '',
    },
    hours: { groups: [group(true, '12:00'), group(false, '10:00')] },
};
const PARTS = {
    address: 'Adres',
    email: 'E-mail',
    hours: 'Tijden 12:00 10:00',
    map: 'De kaart',
    phone: 'Telefoon',
    text: 'Verzonnen tekst',
    title: 'Kom langs',
} as const;

async function shownWith(switches: Switches): Promise<string[]> {
    const block = blockOf('google-map', {
        text: textOf('Verzonnen tekst'),
        title: 'Kom langs',
        ...switches,
    });
    render(
        await GoogleMap({
            block,
            page: openPage({ blocks: [block] }),
            place: BlockPlace.Part,
            searchParams: NO_SEARCH,
        }),
    );
    return Object.entries(PARTS)
        .filter(([, text]) => screen.queryByText(text) !== null)
        .map(([name]) => name);
}

beforeEach(() => {
    readSettings.mockResolvedValue(SETTINGS);
});

describe('the block with the map', () => {
    it.each<[Switches, (keyof typeof PARTS)[]]>([
        [{}, []],
        [{ showContent: false }, ['text', 'title']],
        [{ showContact: false }, ['address', 'email', 'phone']],
        [{ showHours: false }, ['hours']],
        [{ showMap: false }, ['map']],
        [{ showAddress: false }, ['address']],
        [{ showPhone: false }, ['phone']],
        [{ showEmail: false }, ['email']],
    ])('with %j leaves out %j', async (switches, hidden) => {
        const expected = Object.keys(PARTS).filter((name) =>
            hidden.every((part) => part !== name),
        );
        expect(await shownWith(switches)).toEqual(expected);
    });

    it('leads to the store from a page of the store', async () => {
        const block = blockOf('google-map', { text: null });
        render(
            await GoogleMap({
                block,
                page: openPage({ blocks: [block], id: 'butcher' }),
                place: BlockPlace.Part,
                searchParams: NO_SEARCH,
            }),
        );
        expect(screen.getByText('De kaart van de winkel')).toBeDefined();
    });

    it('keeps the last good page when the shop gives no answer', async () => {
        readSettings.mockResolvedValue({ code: 'busy', values: {} });
        await expect(shownWith({})).rejects.toThrow('busy');
    });
});
