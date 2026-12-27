import { createMedusaContainer } from '@medusajs/framework/utils';
import {
    RESTART_WANTED as WATCHED_MARK,
    ShopProgram,
    startedKey,
} from '@minomarkt/infra/docker/restart-turn';
import { matching } from '@minomarkt/medusa/tests/matching';
import { ActorKind, Channel, Role } from '@minomarkt/shared/values/people';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';

import {
    readRestart,
    restart,
    RESTART_ORDER,
    RESTART_WANTED,
} from '~/workflows/system/restart';

const redis = vi.hoisted(() => ({
    isAway: false,
    marks: new Map<string, string>(),
    secondsLeft: 600,
}));
const logged = vi.hoisted(() => vi.fn());

vi.mock('~/lib/redis', () => ({
    withRedis: async (work: (client: unknown) => unknown) => {
        if (redis.isAway) {
            throw new Error('Redis is away');
        }
        return work({
            del: async (key: string) => redis.marks.delete(key),
            get: async (key: string) => redis.marks.get(key) ?? null,
            set: async (
                key: string,
                value: string,
                _unit: string,
                seconds: number,
            ) => {
                redis.marks.set(key, value);
                redis.secondsLeft = seconds;
            },
            ttl: async () => redis.secondsLeft,
        });
    },
}));
vi.mock('~/workflows/access/log-action', async () => {
    const sdk = await import('@medusajs/framework/workflows-sdk');
    return {
        logAction: sdk.createStep('log-action', async (line: unknown) => {
            logged(line);
            return new sdk.StepResponse(null);
        }),
    };
});

function press() {
    return restart(createMedusaContainer()).run({
        input: {
            actor: {
                kind: ActorKind.Staff,
                name: 'Invented Owner',
                role: Role.Owner,
                staffId: 'staff_1',
            },
            channel: Channel.Dashboard,
            key: 'invented-key',
        },
    });
}

function wantedId(): string {
    const wanted: unknown = JSON.parse(
        redis.marks.get(RESTART_WANTED) ?? '{}',
    );
    return z.object({ id: z.string() }).parse(wanted).id;
}

function comeBack(...programs: ShopProgram[]): void {
    for (const program of programs) {
        redis.marks.set(startedKey(program), wantedId());
    }
}

beforeEach(() => {
    logged.mockReset();
    redis.isAway = false;
    redis.secondsLeft = 600;
    redis.marks.clear();
    for (const program of Object.values(ShopProgram)) {
        redis.marks.set(startedKey(program), '');
    }
});

describe('a restart', () => {
    it('writes the mark that every program looks at', async () => {
        await press();
        expect(RESTART_WANTED).toBe(WATCHED_MARK);
        expect(JSON.parse(redis.marks.get(RESTART_WANTED) ?? '{}')).toEqual({
            id: matching(expect.any(String)),
            order: [ShopProgram.Worker, ShopProgram.Web, ShopProgram.Medusa],
        });
        expect(redis.secondsLeft).toBe(600);
        expect(logged).toHaveBeenCalledWith(
            expect.objectContaining({
                details: { programs: [...RESTART_ORDER] },
            }),
        );
    });

    it('says which programs are back', async () => {
        await press();
        comeBack(ShopProgram.Worker);
        redis.marks.delete(startedKey(ShopProgram.Web));
        expect(await readRestart()).toEqual({
            back: ['worker'],
            isReady: false,
            missing: [],
            waiting: ['web', 'medusa'],
        });
        comeBack(ShopProgram.Web, ShopProgram.Medusa);
        expect(await readRestart()).toMatchObject({ isReady: true });
    });

    it('names a program that is not back after 5 minutes', async () => {
        await press();
        redis.marks.delete(startedKey(ShopProgram.Worker));
        redis.secondsLeft = 300;
        expect(await readRestart()).toEqual({
            back: [],
            isReady: false,
            missing: ['worker'],
            waiting: ['web', 'medusa'],
        });
    });

    it('is refused while one runs', async () => {
        await press();
        const first = wantedId();
        comeBack(ShopProgram.Worker);
        await expect(press()).rejects.toMatchObject({
            code: 'shop:already_done',
        });
        expect(wantedId()).toBe(first);
        expect(logged).toHaveBeenCalledTimes(1);
    });

    it('can be done again when all are back, or one stayed away', async () => {
        await press();
        const first = wantedId();
        comeBack(...Object.values(ShopProgram));
        await press();
        const second = wantedId();
        expect(second).not.toBe(first);
        redis.marks.delete(startedKey(ShopProgram.Worker));
        redis.secondsLeft = 200;
        await press();
        expect(wantedId()).not.toBe(second);
    });

    it('fails without a line in the log when Redis is away', async () => {
        redis.isAway = true;
        await expect(press()).rejects.toThrow('Redis is away');
        expect(logged).not.toHaveBeenCalled();
        await expect(readRestart()).rejects.toThrow('Redis is away');
    });
});
