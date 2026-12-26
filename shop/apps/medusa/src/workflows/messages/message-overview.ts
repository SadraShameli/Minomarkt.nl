import { CHAT_MESSAGES, MESSAGES } from '@minomarkt/emails';
import type { InferTypeOf, MedusaContainer } from '@medusajs/framework/types';
import {
    MessageChannel,
    MessageState,
} from '@minomarkt/shared/values/message-kinds';

import { loadJobs } from '../../lib/jobs/run-job.ts';
import { SYSTEM_MODULE } from '../../modules/system/index.ts';
import type { Message } from '../../modules/system/models/message.ts';
import type {
    LastJobRun,
    MessageCount,
    Period,
    SystemService,
} from '../../modules/system/service.ts';
import { SubjectType, subjectOf, subjectText } from './person-message.ts';

const MESSAGES_AT_ONCE = 200;

type MessageRow = InferTypeOf<typeof Message>;

export interface MessageForStaff {
    readonly attempts: number;
    readonly canTryAgain: boolean;
    readonly channel: MessageChannel;
    readonly dueAt: Date;
    readonly error: string | null;
    readonly id: string;
    readonly kind: string;
    readonly label: string;
    readonly place: string | null;
    readonly queuedAt: Date;
    readonly result: string | null;
    readonly sentAt: Date | null;
    readonly state: MessageState;
    readonly subject: { readonly id: string; readonly type: string };
}

export interface MessageOverview {
    readonly counts: readonly MessageCount[];
    readonly messages: readonly MessageForStaff[];
}

export type JobRunForStaff = Omit<LastJobRun, 'job'>;

export interface JobForStaff {
    readonly lastGoodRun: JobRunForStaff | null;
    readonly lastRun: JobRunForStaff | null;
    readonly name: string;
    readonly times: string;
}

function systemOf(scope: MedusaContainer): SystemService {
    return scope.resolve<SystemService>(SYSTEM_MODULE);
}

function labelOf({ channel, kind }: MessageRow): string {
    const { entries }: { entries: readonly { kind: string; label: string }[] } =
        channel === MessageChannel.Email || channel === MessageChannel.Sms
            ? MESSAGES
            : CHAT_MESSAGES;
    return entries.find((entry) => entry.kind === kind)?.label ?? kind;
}

function forStaff(row: MessageRow): MessageForStaff {
    return {
        attempts: row.attempts,
        canTryAgain: row.state === MessageState.Failed && row.values !== null,
        channel: row.channel,
        dueAt: row.due_at,
        error: row.last_error,
        id: row.id,
        kind: row.kind,
        label: labelOf(row),
        place: row.place,
        queuedAt: row.created_at,
        result: row.result,
        sentAt: row.sent_at,
        state: row.state,
        subject: subjectOf(row.subject),
    };
}

export async function readMessages(
    scope: MedusaContainer,
    state: MessageState,
    period: Period,
    { place }: { readonly place?: string } = {},
): Promise<MessageOverview> {
    const system = systemOf(scope);
    const [rows, counts] = await Promise.all([
        system.listMessages(
            {
                created_at: { $gte: period.from, $lt: period.until },
                state,
                ...(place !== undefined && { place }),
            },
            { order: { created_at: 'DESC' }, take: MESSAGES_AT_ONCE },
        ),
        system.countMessages(period),
    ]);
    return { counts, messages: rows.map(forStaff) };
}

export async function readMessagesOfOrder(
    scope: MedusaContainer,
    orderId: string,
): Promise<MessageForStaff[]> {
    const rows = await systemOf(scope).listMessages(
        {
            place: null,
            subject: subjectText({ id: orderId, type: SubjectType.Order }),
        },
        { order: { created_at: 'DESC' }, take: MESSAGES_AT_ONCE },
    );
    return rows.map(forStaff);
}

function newestOf(runs: readonly LastJobRun[]): JobRunForStaff | null {
    const [newest] = runs.toSorted(
        (one, other) => other.started_at.getTime() - one.started_at.getTime(),
    );
    if (!newest) {
        return null;
    }
    const { job: _job, ...run } = newest;
    return run;
}

export async function readJobs(
    scope: MedusaContainer,
): Promise<JobForStaff[]> {
    const [jobs, runs] = await Promise.all([
        loadJobs(),
        systemOf(scope).lastJobRuns(),
    ]);
    return jobs.map(({ config: { name }, times }) => {
        const own = runs.filter(({ job }) => job === name);
        return {
            lastGoodRun: newestOf(own.filter(({ complete }) => complete)),
            lastRun: newestOf(own),
            name,
            times,
        };
    });
}
