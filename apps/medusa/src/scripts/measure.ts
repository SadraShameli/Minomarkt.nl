import { writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

import type { ExecArgs, MedusaContainer } from '@medusajs/framework/types';
import {
    measurementFile,
    type MeasuringPlace,
    MeasuringWishes,
    readMeasurements,
    removeMeasurement,
    removeOldMeasurements,
    startMeasuring,
    stopMeasuring,
} from '@minomarkt/observing/measuring';
import type { FunctionTime } from '@minomarkt/observing/profile';
import { z } from 'zod';

import { readMeasuringPlace } from '../workflows/running/measuring-place.ts';
import {
    compareAddresses,
    compareFunctions,
    type MeasuredSpeed,
    readAddressFigures,
    readMeasuredSpeed,
    readWaitingWork,
    type SpeedChange,
    USUAL_ROWS,
} from '../workflows/running/read-speed.ts';

const USE = `Use one of:
  start [minutes=15] [share=2] [kind=page|dashboard|machines|job] [slower=0] [period=2] [clock=real|processor]
  stop
  state
  report [<name>] [address=<part>] [rows=15] [compare=<earlier name>]
  export [<name>] [address=<part>] [to=<file>]
  remove <name>, remove all or remove old`;

const Words = {
    Export: 'export',
    Remove: 'remove',
    Report: 'report',
    Start: 'start',
    State: 'state',
    Stop: 'stop',
} as const;

const ALLOWED: Readonly<Record<string, readonly string[]>> = {
    [Words.Export]: ['address', 'to'],
    [Words.Remove]: [],
    [Words.Report]: ['address', 'compare', 'rows'],
    [Words.Start]: ['clock', 'kind', 'minutes', 'period', 'share', 'slower'],
    [Words.State]: [],
    [Words.Stop]: [],
};

const Rows = z.coerce.number().int().min(1).default(USUAL_ROWS);

interface Command {
    readonly name: string | undefined;
    readonly values: Readonly<Record<string, string>>;
    readonly word: string;
}

export function readCommand(args: readonly string[]): Command {
    const [word = '', ...rest] = args;
    const allowed = ALLOWED[word];
    const pairs = rest
        .filter((part) => part.includes('='))
        .map((part) => {
            const [key = '', ...value] = part.split('=');
            return [key, value.join('=')] as const;
        });
    const names = rest.filter((part) => !part.includes('='));
    if (
        allowed === undefined ||
        names.length > 1 ||
        pairs.some(([key]) => !allowed.includes(key))
    ) {
        throw new Error(USE);
    }
    return { name: names[0], values: Object.fromEntries(pairs), word };
}

function numberOf(text: string | undefined): number | undefined {
    return text === undefined ? undefined : Number(text);
}

export function readWishes({ values }: Command): MeasuringWishes {
    const wishes = MeasuringWishes.safeParse({
        clock: values.clock,
        kind: values.kind,
        minutes: numberOf(values.minutes),
        periodMilliseconds: numberOf(values.period),
        sharePercent: numberOf(values.share),
        slowerThanMilliseconds: numberOf(values.slower),
    });
    if (!wishes.success) {
        throw new Error(USE);
    }
    return wishes.data;
}

function readPlace(): MeasuringPlace {
    const place = readMeasuringPlace();
    if (place === null) {
        throw new Error('MEASUREMENTS_FOLDER is missing');
    }
    return place;
}

async function readName(
    place: MeasuringPlace,
    name: string | undefined,
): Promise<string> {
    const chosen = name ?? (await readMeasurements(place)).all[0]?.name;
    if (chosen === undefined) {
        throw new Error('There is no measurement yet');
    }
    return chosen;
}

async function readSpeed(
    place: MeasuringPlace,
    name: string,
    address: string | undefined,
): Promise<MeasuredSpeed> {
    const speed = await readMeasuredSpeed(place, name, address);
    if (speed === null) {
        throw new Error(`The measurement ${name} is not there`);
    }
    return speed;
}

function round(milliseconds: number): number {
    return Math.round(milliseconds * 10) / 10;
}

function showTable(title: string, rows: readonly object[]): void {
    console.log(`\n${title}`);
    if (rows.length > 0) {
        console.table(rows);
    } else {
        console.log('Nothing');
    }
}

function showFunctions(
    title: string,
    functions: readonly FunctionTime[],
): void {
    showTable(
        title,
        functions.map(({ name, ownMilliseconds, totalMilliseconds }) => ({
            function: name,
            'own ms': round(ownMilliseconds),
            'total ms': round(totalMilliseconds),
        })),
    );
}

function showChanges(title: string, changes: readonly SpeedChange[]): void {
    showTable(
        title,
        changes.map(({ after, before, name }) => ({
            name,
            'before ms': round(before),
            'after ms': round(after),
            'change ms': round(after - before),
        })),
    );
}

async function showState(place: MeasuringPlace): Promise<void> {
    const { all, running } = await readMeasurements(place);
    console.log(
        running
            ? `Measuring is on until ${running.endsAt}, ${running.sharePercent}% of ${running.kind ?? 'everything'}, slower than ${running.slowerThanMilliseconds ?? 0} ms`
            : 'Measuring is off',
    );
    showTable(
        'Measurements',
        all.map(({ bytes, files, name, startedAt }) => ({
            name,
            startedAt,
            files,
            kilobytes: Math.ceil(bytes / 1024),
        })),
    );
}

async function showFiguresOfSentry(
    { endsAt, startedAt }: { endsAt: string; startedAt: string },
    address: string | undefined,
    rows: number,
): Promise<void> {
    const figures = await readAddressFigures(
        { from: new Date(startedAt), until: new Date(endsAt) },
        address,
    );
    if (figures === null) {
        console.log(
            '\nNo figures of Sentry: SENTRY_ORGANIZATION or SENTRY_READ_KEY is missing, or this is not the live shop',
        );
        return;
    }
    showTable(
        'All requests of that time, by Sentry',
        figures.slice(0, rows).map((row) => ({
            address: row.address,
            requests: Math.round(row.requests),
            'middle ms': round(row.middleMilliseconds),
            'slowest 5% ms': round(row.slowestMilliseconds),
            'database ms': round(row.databaseMilliseconds),
        })),
    );
}

async function showReport(
    scope: MedusaContainer,
    place: MeasuringPlace,
    { name: wanted, values }: Command,
): Promise<void> {
    const rows = Rows.parse(values.rows);
    const name = await readName(place, wanted);
    const speed = await readSpeed(place, name, values.address);
    if (values.compare !== undefined) {
        const before = await readSpeed(place, values.compare, values.address);
        showChanges(
            'Addresses',
            compareAddresses(before, speed).slice(0, rows),
        );
        showChanges(
            'Functions, own time per request',
            compareFunctions(before, speed).slice(0, rows),
        );
        return;
    }
    console.log(`${name}: ${speed.pieces} requests measured`);
    showTable(
        'Addresses',
        speed.addresses.slice(0, rows).map((row) => ({
            address: row.address,
            requests: row.requests,
            'middle ms': round(row.middleMilliseconds),
            'slowest 5% ms': round(row.slowestMilliseconds),
            'processor ms': round(row.processorMilliseconds),
        })),
    );
    showFunctions('Most own time', speed.functions.slice(0, rows));
    showFunctions(
        'Most time with what they call',
        speed.functions
            .toSorted(
                (one, other) => other.totalMilliseconds - one.totalMilliseconds,
            )
            .slice(0, rows),
    );
    showTable(
        'Hottest path',
        speed.hottestPath.map((step) => ({
            function: step.name,
            '%': round(step.share * 100),
        })),
    );
    const about = (await readMeasurements(place)).all.find(
        (measurement) => measurement.name === name,
    );
    if (about !== undefined) {
        await showFiguresOfSentry(about, values.address, rows);
    }
    const waiting = await readWaitingWork(scope);
    console.log(
        `\nWaiting prints: ${waiting.waitingPrints}. Uncertain prints: ${waiting.uncertainPrints}. Failed jobs: ${waiting.failedJobs.join(', ') || 'none'}`,
    );
}

async function exportFile(
    place: MeasuringPlace,
    { name: wanted, values }: Command,
): Promise<void> {
    const name = await readName(place, wanted);
    const content = await measurementFile(place, name, values.address);
    if (content === null) {
        throw new Error(`The measurement ${name} is not there`);
    }
    const file = values.to ?? path.join(tmpdir(), `${name}.cpuprofile`);
    await writeFile(file, content);
    console.log(
        `${file} opens in Chrome (DevTools, Performance) or speedscope`,
    );
}

async function remove(
    place: MeasuringPlace,
    name: string | undefined,
): Promise<void> {
    if (name === undefined) {
        throw new Error(USE);
    }
    if (name === 'old') {
        const removed = await removeOldMeasurements(place, new Date());
        console.log(`${removed} old measurements removed`);
        return;
    }
    const names =
        name === 'all'
            ? (await readMeasurements(place)).all.map((one) => one.name)
            : [name];
    for (const one of names) {
        if (!(await removeMeasurement(place, one))) {
            throw new Error(`The measurement ${one} is not there`);
        }
    }
    console.log(`${names.length} measurements removed`);
}

export default async function measure({
    args,
    container,
}: ExecArgs): Promise<void> {
    const command = readCommand(args);
    const place = readPlace();
    switch (command.word) {
        case Words.Start: {
            const started = await startMeasuring(place, readWishes(command));
            console.log(`${started.name} runs until ${started.endsAt}`);
            return;
        }
        case Words.Stop: {
            console.log(
                (await stopMeasuring(place))
                    ? 'Measuring is off. What was measured stays'
                    : 'Measuring was off already',
            );
            return;
        }
        case Words.State: {
            return showState(place);
        }
        case Words.Report: {
            return showReport(container, place, command);
        }
        case Words.Export: {
            return exportFile(place, command);
        }
        case Words.Remove: {
            return remove(place, command.name);
        }
    }
}
