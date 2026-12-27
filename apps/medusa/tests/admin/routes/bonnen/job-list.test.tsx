import { showInDashboard } from '@minomarkt/medusa/tests/admin/components/orders/pretend-dashboard';
import {
    JobState,
    OrderState,
    PayState,
    WayToPay,
} from '@minomarkt/shared/values/order';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { JobList } from '~/admin/routes/bonnen/job-list';
import type { PrintJobView } from '~/workflows/printing/read/board-shape';

import { inventBoard, inventJob } from './invent-job';

const { run } = vi.hoisted(() => ({ run: vi.fn() }));

vi.mock('~/admin/components/access/use-confirmed-action', () => ({
    useConfirmedAction: () => ({ isRunning: false, run }),
}));

const onSelect = vi.fn();

function list(job: PrintJobView, stationId: string | null, now: string) {
    const { settings, stations } = inventBoard();
    return (
        <JobList
            jobs={[job]}
            now={new Date(now)}
            onSelect={onSelect}
            onWords={vi.fn()}
            selectedId={null}
            settings={{ ...settings, stationId }}
            stations={stations}
            words=""
        />
    );
}

function show(
    changes: Partial<PrintJobView> = {},
    stationId: string | null = 'station_1',
    now = '2027-01-09T14:30:00.000Z',
) {
    return showInDashboard(list(inventJob(changes), stationId, now));
}

beforeEach(() => {
    vi.resetAllMocks();
    run.mockResolvedValue({ answer: { id: 'job_1' }, isDone: true });
});

describe('a job in the list', () => {
    it('shows who, how much, when and where', () => {
        show();
        expect(
            screen.getByRole('button', { name: '#1234 Sam Voorbeeld' }),
        ).toBeDefined();
        expect(screen.getByText(/10,90/)).toBeDefined();
        expect(screen.getByText(/Keuken/)).toBeDefined();
        expect(screen.queryByText('board.overdue')).toBeNull();
    });

    it.each([
        [
            'a difference',
            { openCents: 340, toCollectCents: 340 },
            'board.toPay',
        ],
        ['money that goes back', { openCents: -200 }, 'board.toReturn'],
        [
            'money that staff still pay back',
            { openCents: -200, owedCents: 200 },
            'board.owed',
        ],
    ])('names %s', (_name, changes, text) => {
        const { order } = inventJob();
        show({ order: order && { ...order, ...changes } });
        expect(screen.getByText(text)).toBeDefined();
        expect(
            screen.queryAllByText(/board\.(?:owed|toPay|toReturn)/),
        ).toHaveLength(1);
        expect(screen.queryAllByText(/board\.partPaid/)).toHaveLength(
            text === 'board.toPay' ? 1 : 0,
        );
    });

    it('says of a cash order only that it must be paid', () => {
        const { order } = inventJob();
        show({
            order: order && {
                ...order,
                method: null,
                openCents: 1090,
                payState: PayState.ToPay,
                toCollectCents: 1090,
                way: WayToPay.Cash,
            },
        });
        expect(screen.getByText(/payStates\.to_pay/)).toBeDefined();
        expect(screen.queryByText('board.toPay')).toBeNull();
    });

    it('says that its pickup time is over', () => {
        show({}, 'station_1', '2027-01-09T17:00:00.000Z');
        expect(screen.getByText('board.overdue')).toBeDefined();
    });

    it('opens its order inside the dashboard', () => {
        show();
        expect(
            screen
                .getByRole('link', { name: /board\.created/ })
                .getAttribute('href'),
        ).toBe('/orders/order_1');
    });

    it('is shown without its order when that cannot be read', () => {
        show({ order: null });
        expect(screen.getByText('board.unreadable')).toBeDefined();
    });

    it('is released with one press', async () => {
        show();
        fireEvent.click(
            screen.getByRole('button', { name: 'actions.release' }),
        );
        await waitFor(() => {
            expect(run).toHaveBeenCalledWith(
                expect.objectContaining({
                    address: '/admin/shop/printing/jobs/job_1/release',
                }),
            );
        });
        expect(onSelect).not.toHaveBeenCalled();
    });

    it('asks first when it is uncertain', async () => {
        show({ attempt: 1, state: JobState.Uncertain });
        fireEvent.click(screen.getByRole('button', { name: 'actions.retry' }));
        await waitFor(() => {
            expect(run).toHaveBeenCalledWith(
                expect.objectContaining({
                    address: '/admin/shop/printing/jobs/job_1/retry',
                    title: 'states.uncertain',
                }),
            );
        });
    });

    it('says why a button cannot be used', () => {
        show({}, null);
        const release = screen.getByRole('button', {
            name: 'actions.release',
        });
        expect(release.hasAttribute('disabled')).toBe(true);
        expect(screen.getByText('reasons.no_station')).toBeDefined();
    });

    it('cannot print an order that is cancelled', () => {
        const job = inventJob();
        show({
            order: job.order && { ...job.order, state: OrderState.Cancelled },
            state: JobState.Cancelled,
        });
        expect(screen.getByText('reasons.order_not_printable')).toBeDefined();
    });

    it('keeps the focus when the list is read again', () => {
        const { rerender } = show();
        const name = screen.getByRole('button', {
            name: '#1234 Sam Voorbeeld',
        });
        name.focus();
        rerender(list(inventJob(), 'station_1', '2027-01-09T14:30:05.000Z'));
        expect(document.activeElement).toBe(name);
        expect(name.isConnected).toBe(true);
    });
});
