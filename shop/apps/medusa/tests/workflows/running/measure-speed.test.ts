import type { MedusaContainer } from '@medusajs/framework/types';
import type { StaffPerson } from '@minomarkt/shared/shapes/staff';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
    removeSpeed,
    showMeasurements,
    speedFile,
    startSpeed,
    stopSpeed,
} from '../../../src/workflows/running/measure-speed.ts';

const calls = vi.hoisted(() => ({
    askConfirmation: vi.fn(),
    measurementFile: vi.fn(),
    readMeasurements: vi.fn(),
    readMeasuringPlace: vi.fn(),
    removeMeasurement: vi.fn(),
    startMeasuring: vi.fn(),
    stopMeasuring: vi.fn(),
    useConfirmation: vi.fn(),
    writeLog: vi.fn(),
}));

vi.mock('@minomarkt/observing/measuring', () => ({
    measurementFile: calls.measurementFile,
    MeasurementsFull: class MeasurementsFull extends Error {},
    readMeasurements: calls.readMeasurements,
    removeMeasurement: calls.removeMeasurement,
    startMeasuring: calls.startMeasuring,
    stopMeasuring: calls.stopMeasuring,
}));
vi.mock('../../../src/workflows/running/measuring-place.ts', () => ({
    readMeasuringPlace: calls.readMeasuringPlace,
}));
vi.mock('../../../src/modules/staff/access/confirm.ts', () => ({
    askConfirmation: calls.askConfirmation,
    useConfirmation: calls.useConfirmation,
}));
vi.mock('../../../src/modules/staff/access/log.ts', () => ({
    actorOf: ({ id }: { id: string }) => ({ staffId: id }),
    writeLog: calls.writeLog,
}));

const SCOPE = {} as MedusaContainer;
const OWNER = { id: 'staff_owner' } as StaffPerson;
const WISHES = {
    kind: null,
    minutes: 15,
    sharePercent: 2,
    slowerThanMilliseconds: null,
};
const [ONE, TWO] = ['one', 'two'].map((name) => ({
    name,
    startedAt: '2030-01-09T12:00:00.000Z',
}));

function logged(): unknown[] {
    return calls.writeLog.mock.calls.map(([, { details }]) => details);
}

beforeEach(() => {
    vi.resetAllMocks();
    calls.readMeasuringPlace.mockReturnValue({ folder: '/x', redis: 'x' });
    calls.readMeasurements.mockResolvedValue({
        all: [ONE, TWO],
        running: TWO,
    });
    calls.removeMeasurement.mockResolvedValue(true);
});

describe('starting and stopping', () => {
    it('stand in the log', async () => {
        calls.startMeasuring.mockResolvedValue({ name: 'three' });
        calls.stopMeasuring.mockResolvedValue(true);
        await startSpeed(SCOPE, OWNER, WISHES);
        await stopSpeed(SCOPE, OWNER);
        expect(logged()).toEqual([
            { measurementId: 'three', minutes: 15, work: 'start' },
            { measurementId: 'two', work: 'stop' },
        ]);
    });

    it('writes nothing when it was off already', async () => {
        calls.stopMeasuring.mockResolvedValue(false);
        expect(await stopSpeed(SCOPE, OWNER)).toBe(false);
        expect(calls.writeLog).not.toHaveBeenCalled();
    });

    it('is refused when the files are full', async () => {
        const { MeasurementsFull } =
            await import('@minomarkt/observing/measuring');
        calls.startMeasuring.mockRejectedValue(new MeasurementsFull());
        await expect(startSpeed(SCOPE, OWNER, WISHES)).rejects.toMatchObject({
            code: 'shop:not_possible_now',
        });
    });

    it('is not possible without a folder, and that is shown', async () => {
        calls.readMeasuringPlace.mockReturnValue(null);
        expect(await showMeasurements()).toMatchObject({ isPossible: false });
        await expect(startSpeed(SCOPE, OWNER, WISHES)).rejects.toMatchObject({
            code: 'shop:not_possible_now',
        });
    });
});

describe('removing', () => {
    it('asks first and says that measuring stops', async () => {
        await removeSpeed(SCOPE, OWNER, 'two', {});
        const [, , , content, lines] = calls.askConfirmation.mock.calls[0] ?? [];
        expect(content).toEqual({ names: ['two'] });
        expect(lines).toContain('Het meten stopt dan ook.');
        expect(calls.removeMeasurement).not.toHaveBeenCalled();
    });

    it('asks once for all of them', async () => {
        await removeSpeed(SCOPE, OWNER, 'all', {});
        expect(calls.askConfirmation.mock.calls[0]?.[3]).toEqual({
            names: ['one', 'two'],
        });
    });

    it('takes only what was confirmed', async () => {
        calls.useConfirmation.mockResolvedValue({ names: ['one'] });
        expect(
            await removeSpeed(SCOPE, OWNER, 'all', { confirmation: 'code' }),
        ).toBe(1);
        expect(calls.removeMeasurement).toHaveBeenCalledExactlyOnceWith(
            expect.anything(),
            'one',
        );
        expect(logged()).toEqual([{ measurementId: 'one', work: 'remove' }]);
    });

    it('does not know a measurement that is gone', async () => {
        await expect(
            removeSpeed(SCOPE, OWNER, 'gone', {}),
        ).rejects.toMatchObject({ code: 'shop:not_found' });
    });
});

it('has no file of an unknown measurement', async () => {
    calls.measurementFile.mockResolvedValue(null);
    await expect(speedFile('gone')).rejects.toMatchObject({
        code: 'shop:not_found',
    });
});
