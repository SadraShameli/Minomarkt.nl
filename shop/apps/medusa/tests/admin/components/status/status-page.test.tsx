import { Role } from '@minomarkt/shared/values/people';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
    cleanup,
    fireEvent,
    render,
    screen,
    waitFor,
} from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { placeOf } from '../../../../src/admin/components/status/attention.tsx';
import { stateOf } from '../../../../src/admin/components/status/connections.tsx';
import type { ServiceStatus } from '../../../../src/admin/components/status/read-status.ts';
import { StatusPage } from '../../../../src/admin/components/status/status-page.tsx';

const ask = vi.fn();
const NOW = '2030-01-09T12:00:00.000Z';
const FAILED = {
    canTryAgain: true,
    channel: 'email',
    error: 'Invented fault',
    id: 'message_1',
    label: 'Verzonnen mail',
    queuedAt: NOW,
    subject: { id: 'order_1', type: 'order' },
};
const BREVO: ServiceStatus = {
    answer: 'good',
    isOn: true,
    isTest: false,
    key: 'set',
    lastError: null,
    lastGoodAt: NOW,
    service: 'brevo',
    waiting: 0,
};
const STATUS = {
    attention: [
        { concern: 'jobs_stopped', subject: null },
        { concern: 'key_missing', subject: 'lettermint' },
    ],
    backup: { content: null, isRead: true },
    connections: {
        content: {
            google: { permissions: { analytics: 'works' } },
            services: [BREVO],
        },
        isRead: true,
    },
    jobs: { content: [], isRead: true },
    messages: { content: { alerts: [], counts: [] }, isRead: true },
    printers: { isRead: false },
    readAt: NOW,
    telegram: { content: { bots: [], chats: [] }, isRead: true },
};

function show(role: Role) {
    vi.stubGlobal('fetch', ask);
    ask.mockImplementation(async (address: string) => {
        if (address.endsWith('/restart')) {
            return Response.json({ restart: null });
        }
        if (address.endsWith('/speed')) {
            return Response.json({ all: [], isPossible: true, running: null });
        }
        return Response.json(
            address.endsWith('/retry')
                ? { state: 'open' }
                : {
                      failed: [FAILED],
                      status: role === Role.Owner ? STATUS : null,
                  },
        );
    });
    render(
        <QueryClientProvider
            client={
                new QueryClient({ defaultOptions: { queries: { retry: false } } })
            }
        >
            <MemoryRouter>
                <StatusPage />
            </MemoryRouter>
        </QueryClientProvider>,
    );
}

beforeEach(() => {
    vi.resetAllMocks();
});

afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
});

describe('the page Status', () => {
    it('puts what needs attention on top, with what to do', async () => {
        show(Role.Owner);
        const titles = await screen.findAllByText(/status\.concerns\..*title/);
        expect(titles.map(({ textContent }) => textContent)).toEqual([
            'status.concerns.jobs_stopped.title',
            'status.concerns.key_missing.title',
        ]);
        expect(
            screen.getByText('status.concerns.jobs_stopped.todo'),
        ).toBeTruthy();
    });

    it('says which block cannot be read, and shows the others', async () => {
        show(Role.Owner);
        expect(await screen.findAllByText('status.unread')).toHaveLength(1);
        expect(screen.getByText('status.services.good')).toBeTruthy();
    });

    it('lets the owner try a message again', async () => {
        show(Role.Owner);
        fireEvent.click(
            await screen.findByRole('button', { name: 'status.tryAgain' }),
        );
        await waitFor(() =>
            expect(ask).toHaveBeenCalledWith(
                '/admin/shop/messages/message_1/retry',
                expect.objectContaining({ method: 'POST' }),
            ),
        );
    });

    it('gives staff only the messages that keep failing', async () => {
        show(Role.Staff);
        expect(await screen.findByText(/Verzonnen mail/)).toBeTruthy();
        expect(screen.queryByRole('button')).toBeNull();
        expect(screen.queryByText('status.title')).toBeNull();
    });
});

describe('where to solve it', () => {
    it.each([
        [
            { concern: 'key_missing', subject: 'lettermint' },
            '/settings/winkel/keys',
        ],
        [
            { concern: 'key_refused', subject: 'algolia' },
            '/settings/winkel/search',
        ],
        [{ concern: 'printer_silent', subject: 'Keuken' }, '/bonnen'],
        [{ concern: 'backup_late', subject: 'copy' }, null],
    ] as const)('%o', (concern, place) => {
        expect(placeOf(concern)).toBe(place);
    });
});

describe('the state of a service', () => {
    it.each([
        [{}, 'good'],
        [{ isOn: false, key: 'missing' }, 'off'],
        [{ key: 'unreadable' }, 'unreadable'],
        [{ answer: 'refused' }, 'refused'],
        [{ answer: 'unknown' }, 'unknown'],
        [{ answer: 'not_asked' }, 'good'],
    ] as const)('%o is %s', (more, state) => {
        expect(stateOf({ ...BREVO, ...more })).toBe(state);
    });
});
