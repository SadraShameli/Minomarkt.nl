import { randomUUID } from 'node:crypto';

import { LockMode } from '@medusajs/framework/mikro-orm/core';
import type { SqlEntityManager } from '@medusajs/framework/mikro-orm/knex';
import type {
    Context,
    DAL,
    FindConfig,
    InferTypeOf,
} from '@medusajs/framework/types';
import { MedusaService } from '@medusajs/framework/utils';
import { forgetPersonOf } from '@minomarkt/print/receipt/build-receipt';
import { Receipt } from '@minomarkt/shared/shapes/receipt';
import { JobState } from '@minomarkt/shared/values/order';

import {
    claimFor,
    type ClaimRequest,
    columnsOf,
    eventColumns,
    jobOf,
} from './claim.ts';
import {
    ACTIVE_STATES,
    DONE_STATES,
    expire,
    IN_HAND,
    isActive,
    type Job,
    JOB_MESSAGES,
    type JobEvent,
    type JobStep,
    NEEDS_ATTENTION,
} from './job-machine.ts';
import { PrintJob } from './models/print-job';
import { PrintJobEvent } from './models/print-job-event';
import { PrintStation } from './models/print-station';
import { PrintRefusal } from './refusals.ts';
import { WITHDRAWN } from './stations.ts';

export type JobRow = InferTypeOf<typeof PrintJob>;
export type StationRow = InferTypeOf<typeof PrintStation>;

export interface NewJob {
    readonly fingerprint: string | null;
    readonly isReleased: boolean;
    readonly now: Date;
    readonly orderId: string;
    readonly person: string | null;
    readonly receipt: Receipt | null;
    readonly requestId: string;
    readonly stationId: string | null;
}

export interface NewStation {
    readonly id: string;
    readonly keyHash: string;
    readonly name: string;
    readonly paper: StationRow['paper'];
}

export type MadeJob =
    | {
          readonly id: string;
          readonly isNew: boolean;
          readonly refusal: null;
      }
    | { readonly id: string; readonly refusal: PrintRefusal };

export interface JobChange {
    readonly person: string | null;
    readonly receipt?: Receipt;
    readonly step: (job: Job) => JobStep;
}

export type ChangedJob =
    | { readonly job: Job; readonly refusal: null }
    | { readonly refusal: PrintRefusal };

export const ACTIVE_ON_BOARD = 100;
export const FINISHED_ON_BOARD = 100;

export type BoardJob = Pick<
    JobRow,
    | 'attempt'
    | 'created_at'
    | 'id'
    | 'message'
    | 'order_id'
    | 'printer_number'
    | 'request_id'
    | 'state'
    | 'station_id'
    | 'updated_at'
> & {
    readonly events: readonly Pick<
        JobRow['events'][number],
        'attempt' | 'message' | 'person' | 'state' | 'time'
    >[];
};

export interface JobsForBoard {
    readonly attention: number;
    readonly jobs: readonly BoardJob[];
    readonly waiting: number;
}

const NEWEST_FIRST = { created_at: 'DESC', id: 'DESC' } as const;

const SHOWN_ON_BOARD = {
    relations: ['events'],
    select: [
        'attempt',
        'created_at',
        'events.attempt',
        'events.id',
        'events.message',
        'events.person',
        'events.state',
        'events.time',
        'id',
        'message',
        'order_id',
        'printer_number',
        'request_id',
        'state',
        'station_id',
        'updated_at',
    ],
};

const FOR_CHANGE = {
    options: { lockMode: LockMode.PESSIMISTIC_WRITE },
};

const OLDEST_FIRST = { created_at: 'ASC', id: 'ASC' } as const;

const ONE_AFTER_ANOTHER =
    'select pg_advisory_xact_lock(hashtextextended(?, 0))';

const CLEAR_OLD_CONTENT = `
    update "print_job" set "receipt" = null
    where "id" in (
        select "id" from "print_job"
        where "receipt" is not null and "created_at" < ?
        order by "created_at"
        limit ?
    )
    returning "id"`;

export class PrintingService extends MedusaService({
    PrintStation,
    PrintJob,
    PrintJobEvent,
}) {
    protected readonly baseRepository_: DAL.RepositoryService;

    constructor(container: { baseRepository: DAL.RepositoryService }) {
        super(container);
        this.baseRepository_ = container.baseRepository;
    }

    makeJob(input: NewJob): Promise<MadeJob> {
        const { now, orderId, person, requestId } = input;
        return this.inTransaction(async (context, manager) => {
            await manager.execute(ONE_AFTER_ANOTHER, [`print:${orderId}`]);
            const jobs = await this.listPrintJobs(
                { $or: [{ order_id: orderId }, { request_id: requestId }] },
                { order: OLDEST_FIRST },
                context,
            );
            const same = jobs.find((job) => job.request_id === requestId);
            if (same) {
                return same.order_id === orderId
                    ? { id: same.id, isNew: false, refusal: null }
                    : { id: same.id, refusal: PrintRefusal.OtherRequest };
            }
            const active = jobs.find(isActive);
            if (active) {
                return {
                    id: active.id,
                    refusal:
                        active.state === JobState.Uncertain
                            ? PrintRefusal.JobUncertain
                            : PrintRefusal.JobActive,
                };
            }
            const state = input.isReleased ? JobState.Queued : JobState.Held;
            const message = JOB_MESSAGES.made;
            const made = await this.createPrintJobs(
                {
                    id: randomUUID(),
                    request_id: requestId,
                    order_id: orderId,
                    station_id: input.stationId,
                    state,
                    receipt: input.receipt,
                    fingerprint: input.fingerprint,
                    message,
                },
                context,
            );
            await this.addEvent(
                made.id,
                { attempt: 0, message, state, time: now },
                person,
                context,
            );
            return { id: made.id, isNew: true, refusal: null };
        });
    }

    changeJob(
        id: string,
        { person, receipt, step }: JobChange,
    ): Promise<ChangedJob> {
        return this.inTransaction(async (context) => {
            const row = await this.findJobForChange(id, context);
            if (row === undefined) {
                return { refusal: PrintRefusal.Changed };
            }
            const taken = step(jobOf(row));
            if (!taken.ok) {
                return { refusal: taken.refusal };
            }
            await this.saveStep(id, taken, person, context, receipt);
            return { job: taken.job, refusal: null };
        });
    }

    claimJob(request: ClaimRequest): Promise<Job | null> {
        const { jobId, stationId } = request;
        return this.inTransaction(async (context) => {
            const [station] = await this.listPrintStations(
                { id: stationId, on: true },
                { ...FOR_CHANGE },
                context,
            );
            if (!station) {
                return null;
            }
            const inHand = await this.listPrintJobs(
                { state: [...IN_HAND], station_id: stationId },
                { select: ['id', 'state'] },
                context,
            );
            const row = await this.findJobForChange(jobId, context);
            const step = claimFor(request, inHand, row);
            if (step === null || !step.ok) {
                return null;
            }
            await this.saveStep(jobId, step, null, context);
            return step.job;
        });
    }

    listQueuedJobs(stationId: string, atMost: number): Promise<JobRow[]> {
        return this.listPrintJobs(
            { state: JobState.Queued, station_id: stationId },
            { order: OLDEST_FIRST, take: atMost },
        );
    }

    async expireJobs(now: Date): Promise<void> {
        const late = await this.listPrintJobs(
            { lease_until: { $lte: now }, state: [...IN_HAND] },
            { select: ['id'] },
        );
        for (const { id } of late) {
            await this.changeJob(id, {
                person: null,
                step: (job) => expire(job, now),
            });
        }
    }

    async listJobsForBoard(): Promise<JobsForBoard> {
        const [[active, waiting], [, attention], finished] = await Promise.all([
            this.listAndCountPrintJobs(
                { state: [...ACTIVE_STATES] },
                {
                    ...SHOWN_ON_BOARD,
                    order: NEWEST_FIRST,
                    take: ACTIVE_ON_BOARD,
                },
            ),
            this.listAndCountPrintJobs(
                { state: [...NEEDS_ATTENTION] },
                { select: ['id'], take: 1 },
            ),
            this.listPrintJobs(
                { state: [...DONE_STATES] },
                {
                    ...SHOWN_ON_BOARD,
                    order: { updated_at: 'DESC', id: 'DESC' },
                    take: FINISHED_ON_BOARD,
                },
            ),
        ]);
        return { attention, jobs: [...active, ...finished], waiting };
    }

    async listJobsOfOrder(orderId: string): Promise<JobsForBoard> {
        const jobs = await this.listPrintJobs(
            { order_id: orderId },
            { ...SHOWN_ON_BOARD, order: NEWEST_FIRST },
        );
        return {
            attention: jobs.filter(({ state }) =>
                NEEDS_ATTENTION.includes(state),
            ).length,
            jobs,
            waiting: jobs.filter(isActive).length,
        };
    }

    async addStation({
        id,
        keyHash,
        name,
        paper,
    }: NewStation): Promise<StationRow> {
        return this.createPrintStations({
            id,
            key_hash: keyHash,
            name,
            paper,
        });
    }

    async withdrawStation(id: string): Promise<StationRow | null> {
        return this.changeStation(id, WITHDRAWN);
    }

    async noteStationSeen(
        id: string,
        now: Date,
        message: string,
    ): Promise<void> {
        await this.changeStation(id, { last_seen_at: now, message });
    }

    async clearOldContent(before: Date, atMost: number): Promise<number> {
        return this.inTransaction(async (_context, manager) => {
            const cleared = await manager.execute(CLEAR_OLD_CONTENT, [
                before,
                atMost,
            ]);
            return cleared.length;
        });
    }

    async forgetPerson(orderIds: readonly string[]): Promise<void> {
        if (orderIds.length === 0) {
            return;
        }
        await this.inTransaction(async (context) => {
            const jobs = await this.listPrintJobs(
                { order_id: [...orderIds], receipt: { $ne: null } },
                { ...FOR_CHANGE },
                context,
            );
            await this.updatePrintJobs(
                jobs.map(({ id, receipt }) => {
                    const known = Receipt.safeParse(receipt).data;
                    return {
                        id,
                        receipt: known ? forgetPersonOf(known) : null,
                    };
                }),
                context,
            );
        });
    }

    private inTransaction<Result>(
        work: (
            context: Context,
            manager: SqlEntityManager,
        ) => Promise<Result>,
    ): Promise<Result> {
        return this.baseRepository_.transaction<SqlEntityManager>((manager) =>
            work({ transactionManager: manager }, manager),
        );
    }

    private async findJobForChange(
        id: string,
        context: Context,
    ): Promise<JobRow | undefined> {
        const forChange: FindConfig<JobRow> = { ...FOR_CHANGE };
        const [job] = await this.listPrintJobs({ id }, forChange, context);
        return job;
    }

    private changeStation(
        id: string,
        changes: Partial<
            Pick<StationRow, 'key_hash' | 'last_seen_at' | 'message' | 'on'>
        >,
    ): Promise<StationRow | null> {
        return this.inTransaction(async (context) => {
            const [station] = await this.listPrintStations(
                { id, on: true },
                { ...FOR_CHANGE },
                context,
            );
            return station
                ? this.updatePrintStations({ id, ...changes }, context)
                : null;
        });
    }

    private async saveStep(
        id: string,
        { event, job }: Extract<JobStep, { ok: true }>,
        person: string | null,
        context: Context,
        receipt?: Receipt,
    ): Promise<void> {
        await this.updatePrintJobs(
            { id, ...columnsOf(job), ...(receipt ? { receipt } : {}) },
            context,
        );
        if (event) {
            await this.addEvent(id, event, person, context);
        }
    }

    private async addEvent(
        jobId: string,
        event: JobEvent,
        person: string | null,
        context: Context,
    ): Promise<void> {
        await this.createPrintJobEvents(
            { job_id: jobId, ...eventColumns(event, person) },
            context,
        );
    }
}
