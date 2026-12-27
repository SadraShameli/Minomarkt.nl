import { createHash, randomUUID } from 'node:crypto';

import type { MedusaContainer } from '@medusajs/framework/types';
import type { ProblemCode } from '@minomarkt/shared/problems';
import { ActionKey } from '@minomarkt/shared/shapes/basics';
import type { Actor, StaffPerson } from '@minomarkt/shared/shapes/staff';
import {
    ActorKind,
    Channel,
    type Role,
} from '@minomarkt/shared/values/people';
import { ActionResult } from '@minomarkt/shared/values/staff-actions';

import { STAFF_MODULE } from '../index.ts';
import type { StaffService } from '../service.ts';
import {
    LOG_DETAILS,
    type LogDetails,
    LoggedAction,
    LogSubject,
} from './log-details.ts';

const VIEW_COUNTS_FOR_IN_MS = 10 * 60_000;

export type StaffActor = Extract<Actor, { kind: typeof ActorKind.Staff }>;

interface EntryOf<Action extends LoggedAction, Details> {
    readonly action: Action;
    readonly channel: Channel;
    readonly details: Details;
    readonly key: string;
    readonly person: Actor;
    readonly result: ActionResult;
    readonly subject: string | null;
}

interface OnlyProblem {
    readonly problem?: ProblemCode;
}

export type LogEntry =
    | EntryOf<LoggedAction, OnlyProblem>
    | {
          [Action in LoggedAction]: EntryOf<Action, LogDetails<Action>>;
      }[LoggedAction];

type WithoutOutcome<Entry> = Entry extends LogEntry
    ? Omit<Entry, 'key' | 'person' | 'result'>
    : never;

export type RefusedEntry = WithoutOutcome<LogEntry>;

export function actorOf({
    id,
    name,
    role,
}: Pick<StaffPerson, 'id' | 'name' | 'role'>): StaffActor {
    return { kind: ActorKind.Staff, name, role, staffId: id };
}

type LogLine = Pick<LogEntry, 'action' | 'key' | 'subject'>;

function rowKeyOf(
    { action, key, subject }: LogLine,
    ...outcome: readonly string[]
): string {
    return createHash('sha256')
        .update(
            JSON.stringify([
                action,
                subject,
                ActionKey.parse(key),
                ...outcome,
            ]),
        )
        .digest('hex');
}

function personOf(person: Actor): { person: string | null; role: Role | null } {
    return person.kind === ActorKind.Staff
        ? { person: person.staffId, role: person.role }
        : { person: null, role: null };
}

async function wasUndone(
    staff: StaffService,
    entry: LogEntry,
): Promise<boolean> {
    const done = rowKeyOf(entry, ActionResult.Done);
    const failed = rowKeyOf(entry, ActionResult.Failed);
    const [last] = await staff.listActionLogs(
        { key: [done, failed] },
        { order: { time: 'DESC' }, select: ['id', 'key'], take: 1 },
    );
    return last?.key === failed;
}

export async function writeLog(
    scope: MedusaContainer,
    entry: LogEntry,
): Promise<boolean> {
    if (entry.channel === Channel.Site) {
        return false;
    }
    const staff = scope.resolve<StaffService>(STAFF_MODULE);
    const row = {
        ...personOf(entry.person),
        action: entry.action,
        channel: entry.channel,
        details: LOG_DETAILS[entry.action].parse(entry.details),
        key: rowKeyOf(entry, entry.result),
        result: entry.result,
        subject: LogSubject.nullable().parse(entry.subject),
        time: new Date(),
    };
    if (await staff.addLogRow(row)) {
        return true;
    }
    return entry.result === ActionResult.Done &&
        (await wasUndone(staff, entry))
        ? staff.addLogRow({ ...row, key: rowKeyOf(entry, 'done_again') })
        : false;
}

export async function findUnlogged<Line extends LogLine>(
    scope: MedusaContainer,
    lines: readonly Line[],
): Promise<Line[]> {
    if (lines.length === 0) {
        return [];
    }
    const keyOf = (line: Line): string => rowKeyOf(line, ActionResult.Done);
    const rows = await scope
        .resolve<StaffService>(STAFF_MODULE)
        .listActionLogs(
            { key: lines.map(keyOf) },
            { select: ['id', 'key'], take: lines.length },
        );
    const known = new Set(rows.map(({ key }) => key));
    return lines.filter((line) => !known.has(keyOf(line)));
}

export async function writeRefused(
    scope: MedusaContainer,
    person: Actor,
    entry: RefusedEntry,
): Promise<void> {
    await writeLog(scope, {
        ...entry,
        key: randomUUID(),
        person,
        result: ActionResult.Refused,
    });
}

export async function logView(
    scope: MedusaContainer,
    {
        channel,
        person,
        screen,
        subject,
    }: {
        readonly channel: Channel;
        readonly person: StaffActor;
        readonly screen: string;
        readonly subject: string;
    },
): Promise<void> {
    const now = Date.now();
    const [seen] = await scope
        .resolve<StaffService>(STAFF_MODULE)
        .listActionLogs(
            {
                action: LoggedAction.PersonView,
                person: person.staffId,
                result: ActionResult.Done,
                subject,
                time: { $gt: new Date(now - VIEW_COUNTS_FOR_IN_MS) },
            },
            { select: ['id'], take: 1 },
        );
    if (seen) {
        return;
    }
    await writeLog(scope, {
        action: LoggedAction.PersonView,
        channel,
        details: { screen },
        key: `view:${person.staffId}:${Math.floor(now / VIEW_COUNTS_FOR_IN_MS)}`,
        person,
        result: ActionResult.Done,
        subject,
    });
}
