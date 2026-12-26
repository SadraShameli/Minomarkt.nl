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
import { Moment } from '@minomarkt/shared/shapes/basics';
import type { StaffPerson } from '@minomarkt/shared/shapes/staff';
import { Channel } from '@minomarkt/shared/values/people';
import {
    ActionResult,
    StaffAction,
} from '@minomarkt/shared/values/staff-actions';
import * as z from 'zod';

import { throwProblem } from '../../lib/problem.ts';
import { withRedis } from '../../lib/redis.ts';
import { actorOf } from '../../modules/staff/access/log.ts';
import { logAction } from '../access/log-action.ts';

const WANTED = 'restart:wanted';
const ENDS_AFTER_SECONDS = '600';
const AWAY_AFTER_MS = 5 * 60_000;

export const RESTART_ORDER = ['worker', 'web', 'medusa'] as const;

type Program = (typeof RESTART_ORDER)[number];

const Wanted = z.object({ at: Moment, id: z.string().min(1) });

export const ProgramState = {
    Away: 'away',
    Back: 'back',
    Waiting: 'waiting',
} as const;

export type ProgramState = (typeof ProgramState)[keyof typeof ProgramState];

export interface RestartProgress {
    readonly isBusy: boolean;
    readonly programs: readonly {
        readonly name: Program;
        readonly state: ProgramState;
    }[];
}

export interface RestartInput {
    readonly key: string;
    readonly person: StaffPerson;
}

const NOTHING: RestartProgress = { isBusy: false, programs: [] };

export function readProgress(
    wanted: z.infer<typeof Wanted>,
    started: readonly (string | null)[],
    now: number,
): RestartProgress {
    const isLate = now - new Date(wanted.at).getTime() >= AWAY_AFTER_MS;
    const programs = RESTART_ORDER.map((name, index) => {
        if (started[index] === wanted.id) {
            return { name, state: ProgramState.Back };
        }
        return {
            name,
            state:
                isLate && started[index] === null
                    ? ProgramState.Away
                    : ProgramState.Waiting,
        };
    });
    const isBusy =
        !programs.every(({ state }) => state === ProgramState.Back) &&
        !programs.some(({ state }) => state === ProgramState.Away);
    return { isBusy, programs };
}

export function readRestart(): Promise<RestartProgress> {
    return withRedis(async (redis) => {
        const [mark, ...started] = await Promise.all([
            redis.get(WANTED),
            ...RESTART_ORDER.map((name) => redis.get(`restart:started:${name}`)),
        ]);
        return mark === null || mark === undefined
            ? NOTHING
            : readProgress(Wanted.parse(JSON.parse(mark)), started, Date.now());
    });
}

const markStep = createStep(
    'mark-restart',
    async () => {
        const { isBusy } = await readRestart();
        if (isBusy) {
            throwProblem(ProblemCode.AlreadyDone, {
                at: null,
                person: null,
                state: null,
            });
        }
        const mark = JSON.stringify({
            at: new Date().toISOString(),
            id: randomUUID(),
            order: RESTART_ORDER,
        });
        await withRedis((redis) =>
            redis.set(WANTED, mark, 'EX', ENDS_AFTER_SECONDS),
        );
        return new StepResponse(null, mark);
    },
    async (mark) => {
        if (mark) {
            await withRedis(async (redis) => {
                if ((await redis.get(WANTED)) === mark) {
                    await redis.del(WANTED);
                }
            });
        }
    },
);

export const restart = createWorkflow(
    'restart',
    (input: WorkflowData<RestartInput>) => {
        markStep();
        logAction(
            transform({ input }, ({ input: { key, person } }) => ({
                action: StaffAction.SystemRestart,
                channel: Channel.Dashboard,
                details: { programs: [...RESTART_ORDER] },
                key,
                person: actorOf(person),
                result: ActionResult.Done,
                subject: null,
            })),
        );
        return new WorkflowResponse(undefined);
    },
);
