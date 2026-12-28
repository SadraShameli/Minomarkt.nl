import { showInDashboard } from '@minomarkt/medusa/tests/admin/components/orders/pretend-dashboard';
import { pretendResizeObserver } from '@minomarkt/medusa/tests/admin/pretend-resize-observer';
import type { SentRequest } from '@minomarkt/medusa/tests/admin/pretend-shop';
import type { ReactNode } from 'react';
import { useLocation } from 'react-router-dom';
import { vi } from 'vitest';

type Answer = (address: string, request: SentRequest) => unknown;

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
    pretendResizeObserver();
    const asked: { address: string; body: unknown; method: string }[] = [];
    vi.stubGlobal('fetch', async (address: string, request: SentRequest) => {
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
    showInDashboard(
        <>
            {content}
            <Place />
        </>,
        '/promotions',
    );
    return asked;
}
