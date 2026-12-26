import { GooglePermission } from '@minomarkt/shared/settings/google';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { GoogleConnection } from '../../../../src/admin/components/google/connection.tsx';
import { PermissionState } from '../../../../src/lib/google/permissions.ts';

const RETURN_ADDRESS =
    'https://dashboard.example.test/admin/shop/google/callback';
const ask = vi.fn();

function answerWith(
    state: PermissionState,
    { hasClient = true, others = {} } = {},
): void {
    ask.mockResolvedValueOnce(
        Response.json({
            hasClient,
            permissions: {
                ...Object.fromEntries(
                    Object.values(GooglePermission).map((name) => [
                        name,
                        state,
                    ]),
                ),
                ...others,
            },
            returnAddress: RETURN_ADDRESS,
        }),
    );
}

function show(address = '/settings/winkel/google') {
    render(
        <MemoryRouter initialEntries={[address]}>
            <QueryClientProvider
                client={
                    new QueryClient({
                        defaultOptions: { queries: { retry: false } },
                    })
                }
            >
                <GoogleConnection />
            </QueryClientProvider>
        </MemoryRouter>,
    );
}

beforeEach(() => {
    vi.resetAllMocks();
    vi.stubGlobal('fetch', ask);
});

afterEach(() => {
    vi.unstubAllGlobals();
});

describe('the connection with Google in the settings', () => {
    it('shows a full connection without help', async () => {
        answerWith(PermissionState.Works);
        show();
        expect(await screen.findAllByText('states.works')).toHaveLength(4);
        expect(screen.queryByText(/^help\./)).toBeNull();
        expect(screen.getByText(RETURN_ADDRESS)).toBeTruthy();
    });

    it('shows what is missing next to what works', async () => {
        answerWith(PermissionState.Works, {
            others: { merchant_center: PermissionState.Missing },
        });
        show();
        expect(await screen.findAllByText('states.works')).toHaveLength(3);
        expect(screen.getAllByText('states.missing')).toHaveLength(1);
        expect(screen.getByText('help.missing')).toBeTruthy();
    });

    it.each([
        [PermissionState.Ended, 'connection.again'],
        [PermissionState.Never, 'connection.connect'],
    ])('shows that it is %s', async (state, button) => {
        answerWith(state);
        show();
        expect(await screen.findAllByText(`states.${state}`)).toHaveLength(4);
        expect(screen.getByText(`help.${state}`)).toBeTruthy();
        expect(screen.getByRole('button', { name: button })).toBeTruthy();
    });

    it('asks for the client first', async () => {
        answerWith(PermissionState.Never, { hasClient: false });
        show();
        expect(await screen.findByText('help.noClient')).toBeTruthy();
        expect(
            screen.getByRole('button', { name: 'connection.connect' }),
        ).toHaveProperty('disabled', true);
    });

    it('tells how the visit to Google ended', async () => {
        answerWith(PermissionState.Never);
        show('/settings/winkel/google?verbinding=cancelled');
        expect(await screen.findByText('outcomes.cancelled')).toBeTruthy();
    });

    it('goes to the address that the shop gives', async () => {
        const assign = vi
            .spyOn(window.location, 'assign')
            .mockImplementation(() => {});
        answerWith(PermissionState.Never);
        show();
        const address = 'https://accounts.example.test/start';
        ask.mockResolvedValueOnce(Response.json({ address }));
        fireEvent.click(
            await screen.findByRole('button', { name: 'connection.connect' }),
        );
        await waitFor(() =>
            expect(assign).toHaveBeenCalledExactlyOnceWith(address),
        );
        expect(ask.mock.calls[1]?.[1]).toMatchObject({ method: 'POST' });
    });
});
