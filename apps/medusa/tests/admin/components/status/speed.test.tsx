import {
    type PretendFetch,
    readBody,
} from '@minomarkt/medusa/tests/admin/pretend-shop';
import { ProblemCode } from '@minomarkt/shared/problems';
import type { SpeedMeasurement } from '@minomarkt/shared/shapes/report';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
    cleanup,
    fireEvent,
    render,
    screen,
    waitFor,
} from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { Speed } from '~/admin/components/status/speed';

const ask = vi.fn<PretendFetch>();
const MEASURED: SpeedMeasurement = {
    bytes: 2000,
    endsAt: '2030-01-09T12:15:00.000Z',
    files: 3,
    kind: 'job',
    name: '20300109T120000-abcdef',
    sharePercent: 2,
    slowerThanMilliseconds: 200,
    startedAt: '2030-01-09T12:00:00.000Z',
};

let shown: object;
let answer: Response;

function sent(): unknown[] {
    return ask.mock.calls.flatMap(([address, request]) =>
        request.method === 'GET'
            ? []
            : [[request.method, address, readBody(request)]],
    );
}

function show(more: object = {}): void {
    shown = { all: [], isPossible: true, running: null, ...more };
    render(
        <QueryClientProvider
            client={
                new QueryClient({
                    defaultOptions: { queries: { retry: false } },
                })
            }
        >
            <Speed />
        </QueryClientProvider>,
    );
}

function type(field: string, value: string): void {
    fireEvent.change(
        screen.getByLabelText(`status.speed.fields.${field}.label`),
        { target: { value } },
    );
}

beforeEach(() => {
    answer = Response.json({});
    vi.stubGlobal('fetch', ask);
    ask.mockImplementation(async (_address, init) =>
        init.method === 'GET' ? Response.json(shown) : answer,
    );
});

afterEach(() => {
    cleanup();
    vi.resetAllMocks();
    vi.unstubAllGlobals();
});

describe('starting', () => {
    it('takes the usual values', async () => {
        show();
        fireEvent.click(
            await screen.findByRole('button', { name: 'status.speed.start' }),
        );
        await waitFor(() =>
            expect(sent()).toEqual([
                [
                    'POST',
                    '/admin/shop/speed/start',
                    {
                        kind: null,
                        minutes: 15,
                        sharePercent: 2,
                        slowerThanMilliseconds: null,
                    },
                ],
            ]),
        );
    });

    it('takes a share with a comma and only slow requests', async () => {
        show();
        await screen.findByRole('button', { name: 'status.speed.start' });
        type('sharePercent', '0,5');
        type('slowerThanMilliseconds', '300');
        fireEvent.click(screen.getByText('status.speed.start'));
        await waitFor(() =>
            expect(sent()).toEqual([
                [
                    'POST',
                    '/admin/shop/speed/start',
                    expect.objectContaining({
                        sharePercent: 0.5,
                        slowerThanMilliseconds: 300,
                    }),
                ],
            ]),
        );
    });

    it('sends nothing for longer than a day', async () => {
        show();
        await screen.findByRole('button', { name: 'status.speed.start' });
        type('minutes', '1441');
        fireEvent.click(screen.getByText('status.speed.start'));
        expect(await screen.findByRole('alert')).toBeTruthy();
        expect(sent()).toEqual([]);
    });

    it('says that old measurements must go first', async () => {
        answer = Response.json(
            {
                code: ProblemCode.NotPossibleNow,
                values: { at: null, person: null, state: null },
            },
            { status: 409 },
        );
        show();
        fireEvent.click(
            await screen.findByRole('button', { name: 'status.speed.start' }),
        );
        expect(await screen.findByText('status.speed.full')).toBeTruthy();
    });
});

describe('what is measured', () => {
    it('shows a measurement of a command, and stops it', async () => {
        show({ all: [MEASURED], running: MEASURED });
        expect(await screen.findByText('status.speed.running')).toBeTruthy();
        expect(screen.getByText('status.speed.runningSlower')).toBeTruthy();
        expect(screen.queryByText('status.speed.start')).toBeNull();
        fireEvent.click(screen.getByText('status.speed.stop'));
        await waitFor(() =>
            expect(sent()).toEqual([['POST', '/admin/shop/speed/stop', {}]]),
        );
    });

    it('can be downloaded and removed', async () => {
        show({ all: [MEASURED] });
        const link = await screen.findByRole('link', {
            name: 'status.speed.download',
        });
        expect(link.getAttribute('href')).toBe(
            `/admin/shop/speed/${MEASURED.name}/file`,
        );
        fireEvent.click(
            screen.getByRole('button', { name: 'status.speed.remove' }),
        );
        await waitFor(() =>
            expect(sent()).toEqual([
                ['DELETE', `/admin/shop/speed/${MEASURED.name}`, {}],
            ]),
        );
    });

    it('offers no start on a server that cannot measure', async () => {
        show({ isPossible: false });
        expect(
            await screen.findByText('status.speed.unavailable'),
        ).toBeTruthy();
        expect(screen.queryByText('status.speed.start')).toBeNull();
    });
});
