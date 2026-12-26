import { createMedusaContainer } from '@medusajs/framework/utils';
import type { StaffPerson } from '@minomarkt/shared/shapes/staff';
import { Role } from '@minomarkt/shared/values/people';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
    readRestart,
    restart,
} from '../../../src/workflows/system/restart.ts';

const { kept, state } = vi.hoisted(() => ({
    kept: new Map<string, string>(),
    state: { isAway: false },
}));

vi.mock('../../../src/lib/redis.ts', () => ({
    withRedis: async (work: (redis: object) => unknown) => {
        if (state.isAway) {
            throw new Error('Redis is away');
        }
        return work({
            del: async (key: string) => kept.delete(key),
            get: async (key: string) => kept.get(key) ?? null,
            set: async (key: string, value: string) => kept.set(key, value),
        });
    },
}));
vi.mock('../../../src/workflows/access/log-action.ts', async () => {
    const sdk = await import('@medusajs/framework/workflows-sdk');
    return {
        logAction: sdk.createStep(
            'log-action',
            async () => new sdk.StepResponse(null),
        ),
    };
});

const owner: StaffPerson = {
    id: 'staff_1',
    userId: 'user_1',
    name: 'Invented Owner',
    email: 'owner@example.test',
    role: Role.Owner,
    telegramNumbers: [],
    secondStepDone: true,
};
const PROGRAMS = ['worker', 'web', 'medusa'];

function press() {
    return restart(createMedusaContainer()).run({
        input: { key: 'invented-key', person: owner },
    });
}

function markOf() {
    return JSON.parse(kept.get('restart:wanted') ?? '{}');
}

beforeEach(() => {
    kept.clear();
    state.isAway = false;
    for (const program of PROGRAMS) {
        kept.set(`restart:started:${program}`, 'earlier');
    }
});

describe('restarting the programs', () => {
    it('marks the order: worker, site, server', async () => {
        await press();
        expect(markOf().order).toEqual(PROGRAMS);
        expect(await readRestart()).toMatchObject({ isBusy: true });
    });

    it('is not started twice', async () => {
        await press();
        const { id } = markOf();
        await expect(press()).rejects.toMatchObject({
            code: 'shop:already_done',
        });
        expect(markOf().id).toBe(id);
    });

    it('is ready when all three are back, and can start again', async () => {
        await press();
        const { id } = markOf();
        for (const program of PROGRAMS) {
            kept.set(`restart:started:${program}`, id);
        }
        const { isBusy, programs } = await readRestart();
        expect(isBusy).toBe(false);
        expect(programs.map((program) => program.state)).toEqual([
            'back',
            'back',
            'back',
        ]);
        await press();
        expect(markOf().id).not.toBe(id);
    });

    it('names a program that does not come back', async () => {
        await press();
        const mark = markOf();
        kept.set(
            'restart:wanted',
            JSON.stringify({
                ...mark,
                at: new Date(Date.now() - 6 * 60_000).toISOString(),
            }),
        );
        kept.set('restart:started:worker', mark.id);
        kept.delete('restart:started:web');
        expect(await readRestart()).toEqual({
            isBusy: false,
            programs: [
                { name: 'worker', state: 'back' },
                { name: 'web', state: 'away' },
                { name: 'medusa', state: 'waiting' },
            ],
        });
    });

    it('fails when Redis is away', async () => {
        state.isAway = true;
        await expect(press()).rejects.toThrow('Redis is away');
    });
});
