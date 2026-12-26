import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { Stations } from '../../../../src/admin/routes/bonnen/stations.tsx';
import type { PrintBoard } from '../../../../src/workflows/printing/read/board-shape.ts';
import { inventBoard } from './invent-job.ts';

const { staff } = vi.hoisted(() => ({
    staff: { isOwner: true, isPending: false },
}));

vi.mock('../../../../src/admin/components/access/use-staff.ts', () => ({
    useStaff: () => staff,
}));
vi.mock(
    '../../../../src/admin/components/access/use-confirmed-action.tsx',
    () => ({
        useConfirmedAction: () => ({ isRunning: false, run: vi.fn() }),
    }),
);
vi.mock('../../../../src/admin/routes/bonnen/print-settings.tsx', () => ({
    PrintSettings: () => <p>the settings</p>,
}));

const SEEN = new Date('2027-01-09T14:29:50.000Z');

function show(secondsLater = 0, changes: Partial<PrintBoard> = {}): void {
    render(
        <Stations
            board={inventBoard(changes)}
            now={new Date(SEEN.getTime() + secondsLater * 1000)}
            onChanged={async () => undefined}
        />,
    );
}

beforeEach(() => {
    staff.isOwner = true;
});

describe('the stations', () => {
    it.each([
        [45, 'stations.online'],
        [46, 'stations.offline'],
    ])('%d seconds after the last sign say %s', (seconds, text) => {
        show(seconds);
        expect(screen.getByText(text)).toBeDefined();
    });

    it('show the last fault of the connector', () => {
        const [station] = inventBoard().stations;
        if (!station) {
            throw new Error('The invented board has no station.');
        }
        const message = 'De printer reageert niet.';
        show(0, { stations: [{ ...station, message }] });
        expect(screen.getByText(message)).toBeDefined();
    });

    it('can be paired and withdrawn by the owner', () => {
        show();
        expect(
            screen.getAllByRole('button').map((one) => one.textContent),
        ).toEqual(['pair.title', 'pair.revoke']);
        expect(screen.getByText('the settings')).toBeDefined();
    });

    it('are only shown to staff', () => {
        staff.isOwner = false;
        show();
        expect(screen.getByText('Keuken')).toBeDefined();
        expect(screen.queryAllByRole('button')).toEqual([]);
        expect(screen.queryByText('the settings')).toBeNull();
    });

    it('say how to pair one, and that the VAT number is missing', () => {
        show(0, { hasVatNumber: false, stations: [] });
        expect(screen.getByText('stations.noStation')).toBeDefined();
        expect(screen.getByText('settings.noVatNumber')).toBeDefined();
    });
});
