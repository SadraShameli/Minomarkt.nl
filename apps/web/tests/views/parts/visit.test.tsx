import { facts } from '@minomarkt/web/tests/features/findability/structured-data/facts';
import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
    readVisit,
    VisitDetails,
    VisitHours,
    VisitWords,
} from '~/views/parts/visit';

import { blockOf, textOf } from '../page';

const { readSettings, readStatus } = vi.hoisted(() => ({
    readSettings: vi.fn(),
    readStatus: vi.fn(),
}));

vi.mock('~/server/shop', () => ({ readSettings, readStatus }));
vi.mock('~/components/map/shop-map', () => ({ ShopMap: () => null }));
vi.mock('~/server/content/page-links', () => ({}));

async function show(switches: Readonly<Record<string, boolean>>) {
    const visit = await readVisit(
        blockOf('google-map', {
            text: textOf('Naast de ingang.'),
            title: 'Kom langs',
            ...switches,
        }),
    );
    if (visit === null) {
        throw new Error('No visit');
    }
    render(
        <>
            <VisitWords visit={visit} />
            <VisitDetails visit={visit} />
            <VisitHours hours={visit.hours} />
            {visit.hasMap && <p>Kaart</p>}
        </>,
    );
}

function shownParts() {
    return {
        address: screen.queryByText('Adres') !== null,
        email: screen.queryByText('E-mail') !== null,
        hours: screen.queryByRole('table') !== null,
        map: screen.queryByText('Kaart') !== null,
        phone: screen.queryByText('Telefoon') !== null,
        words: screen.queryByText('Naast de ingang.') !== null,
    };
}

const ALL = {
    address: true,
    email: true,
    hours: true,
    map: true,
    phone: true,
    words: true,
};

beforeEach(() => {
    readSettings.mockResolvedValue(facts.settings);
    readStatus.mockResolvedValue(facts.status);
});

describe('the visit of a page', () => {
    it.each([
        [{}, ALL],
        [{ showAddress: false }, { ...ALL, address: false }],
        [{ showPhone: false }, { ...ALL, phone: false }],
        [{ showEmail: false }, { ...ALL, email: false }],
        [{ showHours: false }, { ...ALL, hours: false }],
        [{ showMap: false }, { ...ALL, map: false }],
        [{ showContent: false }, { ...ALL, words: false }],
        [
            { showContact: false },
            { ...ALL, address: false, email: false, phone: false },
        ],
    ])('takes away only what %j switches off', async (switches, shown) => {
        await show(switches);
        expect(shownParts()).toEqual(shown);
    });

    it('is not there without its block', async () => {
        expect(await readVisit(null)).toBeNull();
    });

    it('keeps the last good page when the shop gives no answer', async () => {
        readStatus.mockResolvedValue({ code: 'busy', values: {} });
        await expect(show({})).rejects.toThrow('busy');
    });
});
