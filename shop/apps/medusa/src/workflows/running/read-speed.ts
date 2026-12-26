import type { MedusaContainer } from '@medusajs/framework/types';
import {
    joinPieces,
    type MeasuringPlace,
    type Piece,
    readPieces,
} from '@minomarkt/observing/measuring';
import {
    type FunctionTime,
    type PathStep,
    readFunctionTimes,
    readHottestPath,
} from '@minomarkt/observing/profile';
import { mayLeave, OutsideService } from '@minomarkt/shared/mode';
import { JobState } from '@minomarkt/shared/values/order';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';
import { z } from 'zod';

import { readEnvironment } from '../../environment.ts';
import { PRINTING_MODULE } from '../../modules/printing/index.ts';
import type { PrintingService } from '../../modules/printing/service.ts';
import { readSettings } from '../../modules/system/settings/read.ts';
import { readJobs } from '../messages/message-overview.ts';

export const USUAL_ROWS = 15;

const MOST_ROWS = 100;
const LONGEST_ANSWER_MS = 15_000;
const SLOWEST_SHARE = 0.95;
const REGION_OF_DSN = /\.ingest\.([a-z]{2})\.sentry\.io$/;

const Field = {
    Address: 'transaction',
    Count: 'count()',
    DatabaseTime: 'sum(span.duration)',
    Middle: 'p50(span.duration)',
    Slowest: 'p95(span.duration)',
} as const;

const AddressRows = z.object({
    data: z.array(
        z.object({
            [Field.Address]: z.string(),
            [Field.Count]: z.number(),
            [Field.Middle]: z.number(),
            [Field.Slowest]: z.number(),
        }),
    ),
});

const DatabaseRows = z.object({
    data: z.array(
        z.object({
            [Field.Address]: z.string(),
            [Field.DatabaseTime]: z.number(),
        }),
    ),
});

export interface Period {
    readonly from: Date;
    readonly until: Date;
}

export interface AddressFigures {
    readonly address: string;
    readonly databaseMilliseconds: number;
    readonly middleMilliseconds: number;
    readonly requests: number;
    readonly slowestMilliseconds: number;
}

export interface MeasuredAddress {
    readonly address: string;
    readonly middleMilliseconds: number;
    readonly processorMilliseconds: number;
    readonly requests: number;
    readonly slowestMilliseconds: number;
}

export interface MeasuredSpeed {
    readonly addresses: readonly MeasuredAddress[];
    readonly functions: readonly FunctionTime[];
    readonly hottestPath: readonly PathStep[];
    readonly pieces: number;
}

export interface SpeedChange {
    readonly after: number;
    readonly before: number;
    readonly name: string;
}

export interface WaitingWork {
    readonly failedJobs: readonly string[];
    readonly uncertainPrints: number;
    readonly waitingPrints: number;
}

export function valueAt(values: readonly number[], share: number): number {
    const sorted = values.toSorted((one, other) => one - other);
    return sorted[Math.max(0, Math.ceil(sorted.length * share) - 1)] ?? 0;
}

export function summariseAddresses(
    pieces: readonly Piece[],
): readonly MeasuredAddress[] {
    return [...Map.groupBy(pieces, ({ address }) => address)]
        .map(([address, own]) => {
            const times = own.map(({ milliseconds }) => milliseconds);
            return {
                address,
                middleMilliseconds: valueAt(times, 0.5),
                processorMilliseconds: valueAt(
                    own.map((piece) => piece.processorMilliseconds),
                    0.5,
                ),
                requests: own.length,
                slowestMilliseconds: valueAt(times, SLOWEST_SHARE),
            };
        })
        .toSorted(
            (one, other) =>
                other.slowestMilliseconds - one.slowestMilliseconds,
        );
}

export async function readMeasuredSpeed(
    place: Pick<MeasuringPlace, 'folder'>,
    name: string,
    addressPart = '',
): Promise<MeasuredSpeed | null> {
    const pieces = await readPieces(place, name, addressPart);
    if (pieces === null) {
        return null;
    }
    return {
        addresses: summariseAddresses(pieces),
        functions: readFunctionTimes(
            pieces.map(({ address, profile }) => ({ name: address, profile })),
        ).toSorted((one, other) => other.ownMilliseconds - one.ownMilliseconds),
        hottestPath: readHottestPath(joinPieces(pieces)),
        pieces: pieces.length,
    };
}

export function compareAddresses(
    before: MeasuredSpeed,
    after: MeasuredSpeed,
): readonly SpeedChange[] {
    return after.addresses.flatMap(({ address, middleMilliseconds }) => {
        const then = before.addresses.find((one) => one.address === address);
        return then
            ? [
                  {
                      after: middleMilliseconds,
                      before: then.middleMilliseconds,
                      name: address,
                  },
              ]
            : [];
    });
}

export function compareFunctions(
    before: MeasuredSpeed,
    after: MeasuredSpeed,
): readonly SpeedChange[] {
    const timeOf = ({ functions, pieces }: MeasuredSpeed) =>
        new Map(
            functions.map(({ name, ownMilliseconds }) => [
                name,
                ownMilliseconds / pieces,
            ]),
        );
    const [then, now] = [timeOf(before), timeOf(after)];
    const changeOf = (change: SpeedChange) =>
        Math.abs(change.after - change.before);
    return [...new Set([...then.keys(), ...now.keys()])]
        .map((name) => ({
            after: now.get(name) ?? 0,
            before: then.get(name) ?? 0,
            name,
        }))
        .toSorted((one, other) => changeOf(other) - changeOf(one));
}

async function askSentry<Shape extends z.ZodType>(
    { from, until }: Period,
    question: { fields: readonly string[]; query: string; sort: string },
    shape: Shape,
): Promise<z.infer<Shape> | null> {
    const { SENTRY_ORGANIZATION, SENTRY_READ_KEY } = readEnvironment();
    if (
        !mayLeave(OutsideService.ErrorReports) ||
        SENTRY_ORGANIZATION === undefined ||
        SENTRY_READ_KEY === undefined
    ) {
        return null;
    }
    const { serverDsn } = await readSettings(SettingGroup.Errors);
    const region = URL.canParse(serverDsn)
        ? REGION_OF_DSN.exec(new URL(serverDsn).hostname)?.[1]
        : undefined;
    const host = region === undefined ? 'sentry.io' : `${region}.sentry.io`;
    const address = new URL(
        `https://${host}/api/0/organizations/${encodeURIComponent(SENTRY_ORGANIZATION)}/events/`,
    );
    for (const field of question.fields) {
        address.searchParams.append('field', field);
    }
    address.searchParams.set('dataset', 'spans');
    address.searchParams.set('project', '-1');
    address.searchParams.set('query', question.query);
    address.searchParams.set('sort', question.sort);
    address.searchParams.set('per_page', String(MOST_ROWS));
    address.searchParams.set('start', from.toISOString().slice(0, -1));
    address.searchParams.set('end', until.toISOString().slice(0, -1));
    const answer = await fetch(address, {
        headers: { authorization: `Bearer ${SENTRY_READ_KEY}` },
        redirect: 'error',
        signal: AbortSignal.timeout(LONGEST_ANSWER_MS),
    });
    if (!answer.ok) {
        throw new Error(`Sentry answers ${answer.status}`);
    }
    return shape.parse(await answer.json());
}

export async function readAddressFigures(
    period: Period,
    addressPart = '',
): Promise<readonly AddressFigures[] | null> {
    const part = addressPart.replaceAll(/["*\\]/g, '');
    const only = part === '' ? '' : ` transaction:"*${part}*"`;
    const [addresses, database] = await Promise.all([
        askSentry(
            period,
            {
                fields: [
                    Field.Address,
                    Field.Count,
                    Field.Middle,
                    Field.Slowest,
                ],
                query: `is_transaction:true${only}`,
                sort: `-${Field.Slowest}`,
            },
            AddressRows,
        ),
        askSentry(
            period,
            {
                fields: [Field.Address, Field.DatabaseTime],
                query: `span.op:db*${only}`,
                sort: `-${Field.DatabaseTime}`,
            },
            DatabaseRows,
        ),
    ]);
    if (addresses === null || database === null) {
        return null;
    }
    const inDatabase = new Map(
        database.data.map((row) => [
            row[Field.Address],
            row[Field.DatabaseTime],
        ]),
    );
    return addresses.data.map((row) => ({
        address: row[Field.Address],
        databaseMilliseconds:
            (inDatabase.get(row[Field.Address]) ?? 0) /
            Math.max(1, row[Field.Count]),
        middleMilliseconds: row[Field.Middle],
        requests: row[Field.Count],
        slowestMilliseconds: row[Field.Slowest],
    }));
}

export async function readWaitingWork(
    scope: MedusaContainer,
): Promise<WaitingWork> {
    const printing = scope.resolve<PrintingService>(PRINTING_MODULE);
    const count = async (state: readonly JobState[]): Promise<number> => {
        const [, number] = await printing.listAndCountPrintJobs(
            { state: [...state] },
            { select: ['id'], take: 1 },
        );
        return number;
    };
    const [waitingPrints, uncertainPrints, jobs] = await Promise.all([
        count([JobState.Queued, JobState.Claimed, JobState.Submitting]),
        count([JobState.Uncertain]),
        readJobs(scope),
    ]);
    return {
        failedJobs: jobs
            .filter(
                ({ lastRun }) =>
                    lastRun !== null &&
                    lastRun.finished_at !== null &&
                    !lastRun.complete,
            )
            .map(({ name }) => name),
        uncertainPrints,
        waitingPrints,
    };
}
