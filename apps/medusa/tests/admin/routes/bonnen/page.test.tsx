import { act, fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import PrintingPage from '~/admin/routes/bonnen/page';
import type { PrintBoard } from '~/workflows/printing/read/board-shape';

import { inventBoard } from './invent-job';

const { known, refetch } = vi.hoisted(() => ({
    known: { board: undefined, isFetching: false },
    refetch: vi.fn<() => Promise<void>>(),
}));

vi.mock('~/admin/lib/printing/use-print-board', () => ({
    usePrintBoard: () => ({
        ...known,
        isOld: false,
        isSessionOver: false,
        now: new Date('2027-01-09T14:30:00.000Z'),
        readAt: new Date('2027-01-09T14:30:00.000Z'),
        refetch,
    }),
}));
vi.mock('~/admin/components/access/owner-only', () => ({
    OwnerOnly: () => null,
}));
vi.mock('~/admin/routes/bonnen/job-list', () => ({ JobList: () => null }));
vi.mock('~/admin/routes/bonnen/receipt-preview', () => ({
    ReceiptPreview: () => null,
}));
vi.mock('~/admin/routes/bonnen/sound-switch', () => ({
    SoundSwitch: () => null,
}));
vi.mock('~/admin/routes/bonnen/stations', () => ({ Stations: () => null }));

function show(board: PrintBoard | undefined, isFetching: boolean): HTMLElement {
    Object.assign(known, { board, isFetching });
    render(<PrintingPage />);
    return screen.getByRole('button', { name: 'board.refresh' });
}

beforeEach(() => {
    refetch.mockReset();
});

describe('the button that reads the print queue again', () => {
    it('shows that it is asking until the answer is there', async () => {
        const answer: PromiseWithResolvers<void> = Promise.withResolvers();
        refetch.mockReturnValue(answer.promise);
        const button = show(inventBoard(), false);
        expect(button).toHaveProperty('disabled', false);
        fireEvent.click(button);
        expect(button).toHaveProperty('disabled', true);
        await act(async () => {
            answer.resolve();
            await answer.promise;
        });
        expect(button).toHaveProperty('disabled', false);
    });

    it('stays as it is when the page asks by itself', () => {
        expect(show(inventBoard(), true)).toHaveProperty('disabled', false);
    });

    it('waits with the page for the first answer', () => {
        expect(show(undefined, true)).toHaveProperty('disabled', true);
    });
});
