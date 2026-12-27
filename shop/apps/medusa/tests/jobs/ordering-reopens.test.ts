import type { MedusaContainer } from '@medusajs/framework/types';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { tellOrderingIsStillOff } from '~/jobs/ordering-reopens';

const MOMENT = '2027-01-10T11:00:00.000Z';
const scope = {} as MedusaContainer;

const { raised, settings } = vi.hoisted(() => ({
    raised: vi.fn(),
    settings: { current: {} },
}));

vi.mock('~/lib/jobs/run-job', () => ({
    defineJob: (job: object) => Object.assign(async () => {}, { config: job }),
}));
vi.mock('~/modules/system/settings/read', () => ({
    readSettings: () => Promise.resolve(settings.current),
}));
vi.mock('~/workflows/messages/raise-alert', () => ({
    raiseAlertAlone: () => ({ run: raised }),
}));

beforeEach(() => {
    raised.mockReset();
    vi.useFakeTimers({ now: new Date('2027-01-10T11:00:30.000Z') });
});

afterEach(() => {
    vi.useRealTimers();
});

it('tells the owner once per moment that ordering is still off', async () => {
    settings.current = { enabled: false, reopensAt: MOMENT };
    await tellOrderingIsStillOff(scope);
    expect(raised).toHaveBeenCalledExactlyOnceWith({
        input: {
            kind: 'ordering_still_off',
            subject: { event: MOMENT, id: 'ordering', type: 'settings' },
            values: { alert: 'ordering_still_off', reopensAt: MOMENT },
        },
    });
});

it.each([
    ['ordering is on', { enabled: true, reopensAt: null }],
    ['no moment was given', { enabled: false, reopensAt: null }],
    [
        'the moment is still to come',
        { enabled: false, reopensAt: '2027-01-10T12:00:00.000Z' },
    ],
])('tells nothing when %s', async (_, ordering) => {
    settings.current = ordering;
    await tellOrderingIsStillOff(scope);
    expect(raised).not.toHaveBeenCalled();
});
