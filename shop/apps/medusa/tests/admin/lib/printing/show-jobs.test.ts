import { JobState } from '@minomarkt/shared/values/order';
import { describe, expect, it } from 'vitest';

import {
    ageText,
    isOnline,
    JobFilter,
    showJobs,
} from '~/admin/lib/printing/show-jobs';
import { inventJob } from '@minomarkt/medusa/tests/admin/routes/bonnen/invent-job';

const HELD = inventJob({ id: 'held' });
const FAILED = inventJob({ id: 'failed', state: JobState.Failed });
const SENT = inventJob({
    changedAt: '2027-01-09T14:10:00.000Z',
    id: 'sent',
    state: JobState.Submitted,
});
const CANCELLED = inventJob({
    changedAt: '2027-01-09T14:20:00.000Z',
    id: 'cancelled',
    state: JobState.Cancelled,
});
const ALL = [HELD, FAILED, SENT, CANCELLED];

function idsIn(filter: JobFilter, words = ''): string[] {
    return showJobs(ALL, filter, words).map(({ id }) => id);
}

describe('the list of print jobs', () => {
    it('shows each part of the queue', () => {
        expect(idsIn(JobFilter.Queue)).toEqual(['held', 'failed']);
        expect(idsIn(JobFilter.Attention)).toEqual(['failed']);
        expect(idsIn(JobFilter.History)).toEqual(['cancelled', 'sent']);
        expect(idsIn(JobFilter.All)).toHaveLength(4);
    });

    it('finds by order number, name and job number', () => {
        expect(idsIn(JobFilter.All, '1234')).toHaveLength(4);
        expect(idsIn(JobFilter.All, 'VOORBEELD')).toHaveLength(4);
        expect(idsIn(JobFilter.All, 'sent')).toEqual(['sent']);
        expect(idsIn(JobFilter.All, 'niemand')).toEqual([]);
    });

    it('puts the first pickup first, and no pickup last', () => {
        const without = inventJob({ id: 'broken', order: null });
        const early = inventJob({ id: 'early' });
        const pickup = {
            endsAt: '2027-01-09T15:15:00.000Z',
            startsAt: '2027-01-09T15:00:00.000Z',
        };
        const jobs = [
            without,
            HELD,
            { ...early, order: early.order && { ...early.order, pickup } },
        ];
        expect(
            showJobs(jobs, JobFilter.Queue, '').map(({ id }) => id),
        ).toEqual(['early', 'held', 'broken']);
    });
});

describe('a station', () => {
    it.each([
        [45, true],
        [46, false],
    ])('seen %d seconds ago is online: %s', (seconds, isThere) => {
        const now = new Date('2027-01-09T14:30:00.000Z');
        const seen = new Date(now.getTime() - seconds * 1000).toISOString();
        expect(isOnline(seen, now)).toBe(isThere);
        expect(isOnline(null, now)).toBe(false);
    });
});

describe('the age of an order', () => {
    it.each([
        ['2027-01-09T14:05:00.000Z', '25 minuten'],
        ['2027-01-09T12:05:00.000Z', '2 uur'],
        ['2027-01-07T12:05:00.000Z', '2 dagen'],
        ['2027-01-09T15:00:00.000Z', '0 minuten'],
    ])('since %s is %s', (moment, text) => {
        const now = new Date('2027-01-09T14:30:00.000Z');
        expect(ageText(moment, now).replace('\u00A0', ' ')).toBe(text);
    });
});
