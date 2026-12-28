import { cleanup, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, expect, it, vi } from 'vitest';

import { ChosenPages } from '~/components/frame/chosen-pages';
import type { PageAddresses } from '~/components/frame/page-addresses';
import { NoticePage } from '~/components/page/notice-page';
import { USUAL_ADDRESSES } from '~/content/utilities/usual-addresses';

vi.mock('~/components/drawings/moving-drawing', () => ({
    MovingDrawing: ({ children }: { readonly children: ReactNode }) => children,
}));

function addressesWith(changes: Partial<PageAddresses>): (string | null)[] {
    render(
        <ChosenPages addresses={{ ...USUAL_ADDRESSES, ...changes }}>
            <NoticePage isAnswer trail={[]}>
                Bericht
            </NoticePage>
        </ChosenPages>,
    );
    return ['Menu', 'Onze winkel', 'Contact'].map(
        (name) =>
            screen.queryByRole('link', { name })?.getAttribute('href') ?? null,
    );
}

afterEach(cleanup);

it('goes to the pages the owner chose', () => {
    expect(
        addressesWith({
            contact: '/bezoek/',
            menu: '/kaart/',
            shop: '/toko/',
        }),
    ).toEqual(['/kaart/', '/toko/', '/bezoek/']);
});

it('leaves out the shop when it has no page', () => {
    expect(addressesWith({ shop: null })).toEqual([
        '/menu/',
        null,
        '/contact/',
    ]);
});
