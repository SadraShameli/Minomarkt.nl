import { createHash } from 'node:crypto';

import type { MedusaContainer } from '@medusajs/framework/types';
import { MedusaError } from '@medusajs/framework/utils';
import { ProblemCode } from '@minomarkt/shared/problems';
import { describe, expect, it } from 'vitest';

import { readProblem } from '../../../../src/lib/problem.ts';
import {
    requireOwnJob,
    requireStation,
} from '../../../../src/modules/staff/access/print-station.ts';

const KEY = 'invented-station-key';

const KITCHEN = {
    id: '00000000-0000-4000-8000-000000000001',
    key_hash: createHash('sha256').update(KEY).digest('hex'),
    name: 'Invented kitchen',
    on: true,
    paper: 'thermal',
};

const WITHDRAWN = {
    ...KITCHEN,
    id: '00000000-0000-4000-8000-000000000002',
    on: false,
};

const EMPTIED = {
    ...KITCHEN,
    id: '00000000-0000-4000-8000-000000000003',
    key_hash: '',
};

const JOBS = [
    { id: 'job_kitchen', station_id: KITCHEN.id },
    { id: 'job_elsewhere', station_id: EMPTIED.id },
    { id: 'job_waiting', station_id: null },
];

const scope = {
    resolve: () => ({
        listPrintJobs: async (wanted: { id: string; station_id: string }) =>
            JOBS.filter(
                ({ id, station_id }) =>
                    id === wanted.id && station_id === wanted.station_id,
            ),
        listPrintStations: async (wanted: { id: string; on: boolean }) =>
            [KITCHEN, WITHDRAWN, EMPTIED].filter(
                ({ id, on }) => id === wanted.id && on === wanted.on,
            ),
    }),
} as unknown as MedusaContainer;

async function faultOf(work: Promise<unknown>): Promise<unknown> {
    return work.then(
        () => null,
        (error: unknown) => error,
    );
}

describe('requireStation', () => {
    it('gives the station without the hash of its key', async () => {
        expect(await requireStation(scope, KITCHEN.id, KEY)).toEqual({
            id: KITCHEN.id,
            name: 'Invented kitchen',
            paper: 'thermal',
        });
    });

    it('answers every refusal with the same 401', async () => {
        const faults = await Promise.all(
            [
                ['00000000-0000-4000-8000-000000000009', KEY],
                [WITHDRAWN.id, KEY],
                [KITCHEN.id, 'wrong'],
                [KITCHEN.id, KITCHEN.key_hash],
                [KITCHEN.id, ''],
                [EMPTIED.id, ''],
                [KITCHEN.id, undefined],
                [undefined, undefined],
            ].map(([id, key]) => faultOf(requireStation(scope, id, key))),
        );
        for (const fault of faults) {
            expect(fault).toMatchObject({
                message: 'Unauthorized',
                type: MedusaError.Types.UNAUTHORIZED,
            });
        }
    });
});

describe('requireOwnJob', () => {
    it('accepts a job of the station itself', async () => {
        await expect(
            requireOwnJob(scope, KITCHEN.id, 'job_kitchen'),
        ).resolves.toBeUndefined();
    });

    it.each(['job_elsewhere', 'job_waiting', 'job_unknown'])(
        'refuses %s',
        async (job) => {
            const fault = await faultOf(
                requireOwnJob(scope, KITCHEN.id, job),
            );
            expect(readProblem(fault)?.code).toBe(ProblemCode.NotPossibleNow);
        },
    );
});
