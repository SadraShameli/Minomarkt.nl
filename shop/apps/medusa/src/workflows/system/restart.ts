import { randomUUID } from 'node:crypto';

import {
    createStep,
    createWorkflow,
    StepResponse,
    transform,
    type WorkflowData,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import { ProblemCode } from '@minomarkt/shared/problems';
import {
    ActionResult,
    StaffAction,
} from '@minomarkt/shared/values/staff-actions';
import { z } from 'zod';

import { throwProblem } from '../../lib/problem.ts';
import { withRedis } from '../../lib/redis.ts';
import { logAction } from '../access/log-action.ts';
import type { SystemActInput } from './refresh-site.ts';

export const RESTART_WANTED = 'restart:wanted';

const RESTART_STARTED = 'restart:started:';
const KEEP_SECONDS = 10 * 60;
const SECONDS_TO_COME_BACK = 5 * 60;

export const RESTART_ORDER = ['worker', 'web', 'medusa'] as const;

export type RestartedProgram = (typeof RESTART_ORDER)[number];

const Mark = z.object({ id: z.string().min(1) });

export interface RestartProgress {
    readonly back: readonly RestartedProgram[];
    readonly isReady: boolean;
    readonly missing: readonly RestartedProgram[];
    readonly waiting: readonly RestartedProgram[];
}

type Redis = Bun.RedisClient;

async function progressOf(
    redis: Redis,
    id: string,
    secondsLeft: number,
): Promise<RestartProgress> {
    const marks = await Promise.all(
        RESTART_ORDER.map(async (program) => ({
            program,
            startedWith: await redis.get(`${RESTART_STARTED}${program}`),
        })),
    );
    const isLate = KEEP_SECONDS - secondsLeft >= SECONDS_TO_COME_BACK;
    const back = marks.filter(({ startedWith }) => startedWith === id);
    const missing = marks.filter(
        ({ startedWith }) => startedWith === null && isLate,
    );
    return {
        back: back.map(({ program }) => program),
        isReady: back.length === marks.length,
        missing: missing.map(({ program }) => program),
        waiting: marks
            .filter((mark) => !back.includes(mark) && !missing.includes(mark))
            .map(({ program }) => program),
    };
}

async function readProgress(redis: Redis): Promise<RestartProgress | null> {
    const [text, secondsLeft] = await Promise.all([
        redis.get(RESTART_WANTED),
        redis.ttl(RESTART_WANTED),
    ]);
    return text === null
        ? null
        : progressOf(redis, Mark.parse(JSON.parse(text)).id, secondsLeft);
}

export function readRestart(): Promise<RestartProgress | null> {
    return withRedis(readProgress);
}

async function writeMark(redis: Redis, id: string): Promise<void> {
    const running = await readProgress(redis);
    if (running && !running.isReady && running.missing.length === 0) {
        throwProblem(ProblemCode.AlreadyDone, {
            at: null,
            person: null,
            state: null,
        });
    }
    await redis.set(
        RESTART_WANTED,
        JSON.stringify({ id, order: RESTART_ORDER }),
        'EX',
        KEEP_SECONDS,
    );
}

const markRestartStep = createStep(
    'mark-restart',
    async (_: SystemActInput) => {
        const id = randomUUID();
        await withRedis((redis) => writeMark(redis, id));
        return new StepResponse({ programs: [...RESTART_ORDER] }, id);
    },
    async (id) => {
        if (id) {
            await withRedis(async (redis) => {
                const text = await redis.get(RESTART_WANTED);
                if (
                    text !== null &&
                    Mark.parse(JSON.parse(text)).id === id
                ) {
                    await redis.del(RESTART_WANTED);
                }
            });
        }
    },
);

export const restart = createWorkflow(
    'restart',
    (input: WorkflowData<SystemActInput>) => {
        const marked = markRestartStep(input);
        logAction(
            transform(
                { input, marked },
                ({
                    input: { actor, channel, key },
                    marked: { programs },
                }) => ({
                    action: StaffAction.SystemRestart,
                    channel,
                    details: { programs },
                    key,
                    person: actor,
                    result: ActionResult.Done,
                    subject: null,
                }),
            ),
        );
        return new WorkflowResponse(marked);
    },
);
