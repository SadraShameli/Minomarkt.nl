import type { MedusaContainer } from '@medusajs/framework/types';
import { dayOf } from '@minomarkt/shared/dates';
import { Day, Moment } from '@minomarkt/shared/shapes/basics';
import { captureException } from '@sentry/bun';
import { subHours, subMinutes } from 'date-fns';
import { z } from 'zod';

import { readEnvironment } from '../../environment.ts';
import { SYSTEM_MODULE } from '../../modules/system/index.ts';
import type { SystemService } from '../../modules/system/service.ts';

export const BACKUP_CHECK = 'backup-check';

const CONNECT_SECONDS = 5;
const LONGEST_ANSWER_MS = 60_000;
const LONGEST_UNSENT_MINUTES = 5;
const MINUTES_IN_ONE_FILE = 1;
const LONGEST_AGE_HOURS = {
    copy: 26,
    photos: 3,
    restoreTest: 95 * 24,
} as const;

export const PartState = z.object({
    good: z.boolean(),
    lastGoodAt: Moment.nullable(),
});

export type PartState = z.infer<typeof PartState>;

export const CopiesState = z.object({
    day: Day,
    copy: PartState,
    photos: PartState,
    restoreTest: PartState,
});

export type CopiesState = z.infer<typeof CopiesState>;

export const BackupResult = z.object({
    changes: PartState,
    copies: CopiesState.nullable(),
});

export type BackupResult = z.infer<typeof BackupResult>;

const ChangesRow = z.object({
    last_sent_at: z.date().nullable(),
    waiting_since: z.date().nullable(),
});

const DatabaseCopies = z.array(
    z.object({
        backup: z.array(
            z.object({
                error: z.boolean().nullish(),
                timestamp: z.object({ stop: z.int() }),
            }),
        ),
    }),
);

const PhotoCopies = z.array(z.object({ time: z.coerce.date() }));

const RestoreTests = z.array(
    z.object({ good: z.boolean(), started_at: z.date() }),
);

function newestOf(moments: readonly Date[]): Date | null {
    return moments.reduce<Date | null>(
        (newest, moment) =>
            newest === null || moment > newest ? moment : newest,
        null,
    );
}

function stateOf(good: boolean, lastGoodAt: Date | null): PartState {
    return { good, lastGoodAt: lastGoodAt?.toISOString() ?? null };
}

function stateByAge(newest: Date | null, hours: number, now: Date): PartState {
    return stateOf(newest !== null && newest >= subHours(now, hours), newest);
}

export function judgeChanges(row: unknown, now: Date): PartState {
    const { last_sent_at, waiting_since } = ChangesRow.parse(row);
    const oldest = subMinutes(
        now,
        LONGEST_UNSENT_MINUTES - MINUTES_IN_ONE_FILE,
    );
    return stateOf(
        waiting_since === null || waiting_since > oldest,
        last_sent_at,
    );
}

export function judgeCopy(info: unknown, now: Date): PartState {
    const ends = DatabaseCopies.parse(info)
        .flatMap(({ backup }) => backup)
        .filter(({ error }) => error !== true)
        .map(({ timestamp }) => new Date(timestamp.stop * 1000));
    return stateByAge(newestOf(ends), LONGEST_AGE_HOURS.copy, now);
}

export function judgePhotos(snapshots: unknown, now: Date): PartState {
    const times = PhotoCopies.parse(snapshots).map(({ time }) => time);
    return stateByAge(newestOf(times), LONGEST_AGE_HOURS.photos, now);
}

export function judgeRestoreTest(rows: unknown, now: Date): PartState {
    const tests = RestoreTests.parse(rows);
    const last = newestOf(tests.map(({ started_at }) => started_at));
    const lastGood = newestOf(
        tests
            .filter(({ good }) => good)
            .map(({ started_at }) => started_at),
    );
    const { good, lastGoodAt } = stateByAge(
        lastGood,
        LONGEST_AGE_HOURS.restoreTest,
        now,
    );
    const lastWasGood = last?.getTime() === lastGood?.getTime();
    return { good: good && lastWasGood, lastGoodAt };
}

export async function askMonitor(
    question: (database: Bun.SQL) => PromiseLike<unknown>,
): Promise<unknown> {
    const address = readEnvironment().MONITOR_DATABASE_URL;
    if (address === undefined) {
        throw new Error('MONITOR_DATABASE_URL is missing');
    }
    const database = new Bun.SQL(address, {
        connectionTimeout: CONNECT_SECONDS,
        max: 1,
    });
    const { promise, reject } = Promise.withResolvers<never>();
    const timer = setTimeout(
        () => reject(new Error('The copies gave no answer in time')),
        LONGEST_ANSWER_MS,
    );
    try {
        return await Promise.race([question(database), promise]);
    } finally {
        clearTimeout(timer);
        await database.close({ timeout: 0 });
    }
}

export async function readChanges(): Promise<PartState> {
    const rows = await askMonitor(
        (database) => database`
            SELECT
                (SELECT last_archived_time FROM pg_stat_archiver)
                    AS last_sent_at,
                (
                    SELECT min(modification) FROM pg_ls_archive_statusdir()
                    WHERE name LIKE '%.ready'
                ) AS waiting_since
        `,
    );
    return judgeChanges(z.array(z.unknown()).parse(rows)[0], new Date());
}

const FirstInfo = z.tuple([z.object({ info: z.unknown() })]);

async function readCopy(): Promise<PartState> {
    const rows = await askMonitor(
        (database) => database`SELECT monitor.pgbackrest_info() AS info`,
    );
    return judgeCopy(FirstInfo.parse(rows)[0].info, new Date());
}

async function readPhotos(): Promise<PartState> {
    const rows = await askMonitor(
        (database) => database`SELECT monitor.restic_snapshots() AS info`,
    );
    return judgePhotos(FirstInfo.parse(rows)[0].info, new Date());
}

async function readRestoreTest(): Promise<PartState> {
    const rows = await askMonitor(
        (database) => database`
            SELECT good, max(started_at) AS started_at
            FROM monitor.restore_test
            GROUP BY good
        `,
    );
    return judgeRestoreTest(z.array(z.unknown()).parse(rows), new Date());
}

async function orNotGood(
    reading: Promise<PartState>,
    before: PartState | undefined,
): Promise<PartState> {
    try {
        return await reading;
    } catch (fault) {
        captureException(fault, { tags: { job: BACKUP_CHECK } });
        return { good: false, lastGoodAt: before?.lastGoodAt ?? null };
    }
}

export async function readCopies(
    before: CopiesState | null,
): Promise<CopiesState> {
    const day = dayOf(new Date());
    const [copy, photos, restoreTest] = await Promise.all([
        orNotGood(readCopy(), before?.copy),
        orNotGood(readPhotos(), before?.photos),
        orNotGood(readRestoreTest(), before?.restoreTest),
    ]);
    return { day, copy, photos, restoreTest };
}

export async function readLastCopies(
    scope: MedusaContainer,
): Promise<CopiesState | null> {
    const [last] = await scope
        .resolve<SystemService>(SYSTEM_MODULE)
        .listJobRuns(
            { complete: true, job: BACKUP_CHECK, result: { $ne: null } },
            { order: { started_at: 'DESC' }, take: 1 },
        );
    return last ? BackupResult.parse(last.result).copies : null;
}

export async function readBackupState(
    scope: MedusaContainer,
): Promise<BackupResult> {
    const [changes, copies] = await Promise.all([
        readChanges(),
        readLastCopies(scope),
    ]);
    return { changes, copies };
}
