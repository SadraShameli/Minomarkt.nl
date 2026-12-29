import { WithQuery } from '@minomarkt/web/tests/with-query';
import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';

import { GoogleConnection } from '~/features/account/details/google-connection';
import { createQueryClient } from '~/lib/query/query-client';
import { queryKeys } from '~/lib/query/query-keys';

const mocks = vi.hoisted(() => ({
    showMessage: vi.fn(),
    submitGoogleEnd: vi.fn(),
}));

vi.mock('~/components/messages', () => ({
    MessageType: { Error: 'error', Info: 'info', Success: 'success' },
    showMessage: mocks.showMessage,
}));
vi.mock('~/features/account/google/use-google', () => ({
    useGoogle: () => vi.fn(),
}));
vi.mock('~/features/account/server/actions', () => ({
    submitGoogleEnd: mocks.submitGoogleEnd,
}));

it('shows Google as gone together with its message', async () => {
    const client = createQueryClient();
    const key = queryKeys.account('cus_1');
    vi.spyOn(client, 'invalidateQueries').mockResolvedValue();
    client.setQueryData(key, { customerId: 'cus_1', googleConnected: true });
    mocks.submitGoogleEnd.mockResolvedValue({ received: true });
    render(
        <WithQuery client={client}>
            <GoogleConnection customerId="cus_1" googleConnected />
        </WithQuery>,
    );

    fireEvent.click(screen.getByRole('button'));

    await vi.waitFor(() => {
        expect(mocks.showMessage).toHaveBeenCalledOnce();
    });
    expect(mocks.submitGoogleEnd).toHaveBeenCalledExactlyOnceWith('cus_1');
    expect(client.getQueryData(key)).toEqual({
        customerId: 'cus_1',
        googleConnected: false,
    });
});
