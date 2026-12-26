import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
    GoogleMap,
    type GoogleMapBlock,
} from '~/blocks/google-map/google-map';

const { readSettings } = vi.hoisted(() => ({ readSettings: vi.fn() }));

vi.mock('@payloadcms/richtext-lexical/react', () => ({
    RichText: () => <p>Verzonnen tekst</p>,
}));
vi.mock('~/components/map/shop-map', () => ({
    ShopMap: () => <p>De kaart</p>,
}));
vi.mock('~/components/page/opening-hours', () => ({
    OpeningHours: ({
        pickupHours,
        shopHours,
    }: Record<'pickupHours' | 'shopHours', { opens: string }[]>) => (
        <p>{`Tijden ${pickupHours[0]?.opens} ${shopHours[0]?.opens}`}</p>
    ),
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
        phone: '0201234567',
        vat: '',
    },
    hours: { groups: [group(true, '12:00'), group(false, '10:00')] },
};
const BLOCK: GoogleMapBlock = {
    text: {} as NonNullable<GoogleMapBlock['text']>,
    title: 'Kom langs',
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

async function shownWith(block: GoogleMapBlock): Promise<string[]> {
    render(await GoogleMap({ block: { ...BLOCK, ...block } }));
    return Object.entries(PARTS)
        .filter(([, text]) => screen.queryByText(text) !== null)
        .map(([name]) => name);
}

beforeEach(() => {
    readSettings.mockResolvedValue(SETTINGS);
});

describe('the block with the map', () => {
    it.each<[GoogleMapBlock, (keyof typeof PARTS)[]]>([
        [{}, []],
        [{ showContent: false }, ['text', 'title']],
        [{ showContact: false }, ['address', 'email', 'phone']],
        [{ showHours: false }, ['hours']],
        [{ showMap: false }, ['map']],
        [{ showAddress: false }, ['address']],
        [{ showPhone: false }, ['phone']],
        [{ showEmail: false }, ['email']],
    ])('with %j leaves out %j', async (block, hidden) => {
        const expected = Object.keys(PARTS).filter(
            (name) => !hidden.some((part) => part === name),
        );
        expect(await shownWith(block)).toEqual(expected);
    });

    it('keeps its own words when the settings cannot be read', async () => {
        readSettings.mockResolvedValue({ code: 'busy', values: {} });
        expect(await shownWith({})).toEqual(['map', 'text', 'title']);
    });
});
