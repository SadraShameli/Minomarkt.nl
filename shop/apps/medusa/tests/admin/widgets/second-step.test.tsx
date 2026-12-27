import { Role } from '@minomarkt/shared/values/people';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import SecondStep from '~/admin/widgets/second-step';

const PERSON = {
    email: 'invented@example.test',
    id: 'staff_invented',
    name: 'Invented Person',
    role: Role.Staff as Role,
    secondStepDone: true,
    telegramNumbers: [],
    userId: 'user_invented',
};
const ask = vi.fn();

function Place() {
    return <output>{useLocation().pathname}</output>;
}

function show() {
    render(
        <QueryClientProvider
            client={
                new QueryClient({
                    defaultOptions: { queries: { retry: false } },
                })
            }
        >
            <MemoryRouter initialEntries={['/orders']}>
                <SecondStep />
                <Place />
            </MemoryRouter>
        </QueryClientProvider>,
    );
}

beforeEach(() => {
    vi.resetAllMocks();
    vi.stubGlobal('fetch', ask);
});

describe('a person without a second step', () => {
    it('lands on the profile page', async () => {
        ask.mockImplementation(async () =>
            Response.json({ ...PERSON, secondStepDone: false }),
        );
        show();
        await waitFor(() => {
            expect(screen.getByRole('status').textContent).toBe(
                '/settings/profile',
            );
        });
    });

    it('leaves the others where they are', async () => {
        ask.mockResolvedValue(Response.json(PERSON));
        show();
        await waitFor(() => expect(ask).toHaveBeenCalledOnce());
        expect(screen.getByRole('status').textContent).toBe('/orders');
    });
});
