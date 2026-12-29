import { DepositMode } from '@minomarkt/shared/values/order';
import { WithQuery } from '@minomarkt/web/tests/with-query';
import { act, render, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';

import type { ShownList } from '~/features/account/list/shown-list';
import { OwnSaved } from '~/features/account/saved/own-saved';
import type { ShownSaved } from '~/features/account/saved/shown-saved';
import { createQueryClient } from '~/lib/query/query-client';
import { queryKeys } from '~/lib/query/query-keys';

const { askSavedList, search, visitor } = vi.hoisted(() => ({
    askSavedList: vi.fn(),
    search: { text: '' },
    visitor: { customerId: 'cus_1', savedDishIds: ['pizza'] },
}));

vi.mock('next/navigation', () => ({
    useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
    useSearchParams: () => new URLSearchParams(search.text),
}));
vi.mock('~/features/account/saved/ask-saved-list', () => ({ askSavedList }));
vi.mock('~/features/menu', () => ({
    DishCard: ({ dish }: { readonly dish: { readonly id: string } }) => (
        <p>{dish.id}</p>
    ),
    useVisitor: () => visitor,
}));

const LIST: ShownList = {
    advice: '',
    choices: [],
    clearLabel: 'Wis',
    count: '1 gerecht',
    hasNone: false,
    isFiltered: false,
    page: 1,
    pageAddresses: ['/account/verlanglijst/'],
    word: '',
};

const SAVED = {
    dishes: [{ id: 'pizza' }],
    dishIds: ['pizza'],
    list: LIST,
} as unknown as ShownSaved;

function page(client: ReturnType<typeof createQueryClient>) {
    return (
        <WithQuery client={client}>
            <OwnSaved
                depositMode={DepositMode.Off}
                empty={<p>Nog leeg</p>}
                fault={<p role="alert">Er ging iets mis</p>}
                owner="cus_1"
                texts={{
                    kind: 'Soort',
                    noneFound: 'Niets gevonden',
                    pages: 'Bladzijden',
                    search: 'Zoek',
                }}
            />
        </WithQuery>
    );
}

afterEach(() => {
    search.text = '';
    vi.resetAllMocks();
});

it('keeps the dishes when a search word gets no answer', async () => {
    const client = createQueryClient();
    client.setQueryData(queryKeys.savedList('cus_1', 'nl', ''), SAVED);
    askSavedList.mockResolvedValueOnce(SAVED);
    const { rerender } = render(page(client));
    await act(async () => vi.dynamicImportSettled());
    askSavedList.mockRejectedValue(new Error('The site got status 503.'));
    search.text = 'zoek=soep';
    rerender(page(client));
    await waitFor(() => expect(askSavedList).toHaveBeenCalledTimes(2));
    await act(async () => undefined);
    expect(screen.getByText('pizza')).toBeTruthy();
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.queryByText('Nog leeg')).toBeNull();
});
