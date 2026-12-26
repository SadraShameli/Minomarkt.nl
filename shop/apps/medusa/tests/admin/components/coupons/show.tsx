import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render } from '@testing-library/react';
import type { ReactNode } from 'react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { vi } from 'vitest';

type Answer = (address: string, request: RequestInit) => unknown;

const OWNER = {
    email: 'eigenaar@example.test',
    id: 'staff_1',
    name: 'Verzonnen Eigenaar',
    role: 'owner',
    secondStepDone: true,
    telegramNumbers: [],
    userId: 'user_1',
};

function Place() {
    const { pathname, search } = useLocation();
    return <output data-testid="place">{`${pathname}${search}`}</output>;
}

export function showWithShop(
    content: ReactNode,
    answer: Answer,
    role: 'owner' | 'staff' = 'owner',
) {
    vi.stubGlobal(
        'ResizeObserver',
        class {
            disconnect(): void {}
            observe(): void {}
            unobserve(): void {}
        },
    );
    const asked: { address: string; body: unknown; method: string }[] = [];
    vi.stubGlobal('fetch', async (address: string, request: RequestInit) => {
        if (address === '/admin/shop/me') {
            return Response.json({ ...OWNER, role });
        }
        asked.push({
            address,
            body:
                typeof request.body === 'string'
                    ? JSON.parse(request.body)
                    : null,
            method: request.method ?? 'GET',
        });
        const given = answer(address, request);
        return given instanceof Response ? given : Response.json(given);
    });
    render(
        <QueryClientProvider
            client={
                new QueryClient({
                    defaultOptions: { queries: { retry: false } },
                })
            }
        >
            <MemoryRouter initialEntries={['/promotions']}>
                {content}
                <Place />
            </MemoryRouter>
        </QueryClientProvider>,
    );
    return asked;
}
