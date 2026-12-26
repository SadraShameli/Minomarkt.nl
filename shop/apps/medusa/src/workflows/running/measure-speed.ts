import { randomUUID } from 'node:crypto';

import type { MedusaContainer } from '@medusajs/framework/types';
import {
    measurementFile,
    type Measurements,
    MeasurementsFull,
    type MeasuringPlace,
    readMeasurements,
    removeMeasurement,
    startMeasuring,
    stopMeasuring,
} from '@minomarkt/observing/measuring';
import { dayOf, timeOf } from '@minomarkt/shared/dates';
import { ProblemCode } from '@minomarkt/shared/problems';
import type { SpeedMeasurement } from '@minomarkt/shared/shapes/report';
import type { StaffPerson } from '@minomarkt/shared/shapes/staff';
import { Channel } from '@minomarkt/shared/values/people';
import {
    ActionResult,
    StaffAction,
} from '@minomarkt/shared/values/staff-actions';
import { z } from 'zod';

import { throwProblem } from '../../lib/problem.ts';
import {
    askConfirmation,
    useConfirmation,
} from '../../modules/staff/access/confirm.ts';
import { actorOf, writeLog } from '../../modules/staff/access/log.ts';
import {
    ALL_MEASUREMENTS,
    type MeasureBody,
    type RemoveMeasurementBody,
} from './measure-input.ts';
import { readMeasuringPlace } from './measuring-place.ts';

const action = StaffAction.SpeedMeasure;
const channel = Channel.Dashboard;

const Asked = z.object({ names: z.array(z.string()).min(1) });

export interface ShownMeasurements extends Measurements {
    readonly isPossible: boolean;
}

interface Noted {
    readonly minutes?: number;
    readonly name: string;
    readonly work: 'remove' | 'start' | 'stop';
}

function refuseNow(): never {
    return throwProblem(ProblemCode.NotPossibleNow, {
        at: null,
        person: null,
        state: null,
    });
}

function placeOrRefuse(): MeasuringPlace {
    return readMeasuringPlace() ?? refuseNow();
}

async function note(
    scope: MedusaContainer,
    person: StaffPerson,
    { minutes, name, work }: Noted,
): Promise<void> {
    await writeLog(scope, {
        action,
        channel,
        details: {
            measurementId: name,
            work,
            ...(minutes !== undefined && { minutes }),
        },
        key: randomUUID(),
        person: actorOf(person),
        result: ActionResult.Done,
        subject: null,
    });
}

export async function showMeasurements(): Promise<ShownMeasurements> {
    const place = readMeasuringPlace();
    return place === null
        ? { all: [], isPossible: false, running: null }
        : { ...(await readMeasurements(place)), isPossible: true };
}

export async function startSpeed(
    scope: MedusaContainer,
    person: StaffPerson,
    wishes: MeasureBody,
): Promise<SpeedMeasurement> {
    try {
        const started = await startMeasuring(placeOrRefuse(), wishes);
        await note(scope, person, {
            minutes: wishes.minutes,
            name: started.name,
            work: 'start',
        });
        return started;
    } catch (error) {
        if (error instanceof MeasurementsFull) {
            return refuseNow();
        }
        throw error;
    }
}

export async function stopSpeed(
    scope: MedusaContainer,
    person: StaffPerson,
): Promise<boolean> {
    const place = placeOrRefuse();
    const { running } = await readMeasurements(place);
    const isStopped = await stopMeasuring(place);
    if (isStopped && running !== null) {
        await note(scope, person, { name: running.name, work: 'stop' });
    }
    return isStopped;
}

function lineAbout(chosen: readonly SpeedMeasurement[]): string {
    const [first] = chosen;
    if (first === undefined) {
        return throwProblem(ProblemCode.NotFound, {});
    }
    const startedAt = new Date(first.startedAt);
    return chosen.length === 1
        ? `De meting van ${dayOf(startedAt)} om ${timeOf(startedAt)} verdwijnt.`
        : `${chosen.length} metingen verdwijnen.`;
}

export async function removeSpeed(
    scope: MedusaContainer,
    person: StaffPerson,
    wanted: string,
    { confirmation }: RemoveMeasurementBody,
): Promise<number> {
    const place = placeOrRefuse();
    if (confirmation === undefined) {
        const { all, running } = await readMeasurements(place);
        const chosen = all.filter(
            ({ name }) => wanted === ALL_MEASUREMENTS || name === wanted,
        );
        const isRunning = chosen.some(({ name }) => name === running?.name);
        return askConfirmation(
            scope,
            person,
            action,
            { names: chosen.map(({ name }) => name) },
            [
                lineAbout(chosen),
                ...(isRunning ? ['Het meten stopt dan ook.'] : []),
                'Je kunt dit niet terugdraaien.',
            ],
            { subject: null },
        );
    }
    const { names } = Asked.parse(
        await useConfirmation(scope, person, confirmation, {
            action,
            channel,
        }),
    );
    let removed = 0;
    for (const name of names) {
        if (await removeMeasurement(place, name)) {
            await note(scope, person, { name, work: 'remove' });
            removed += 1;
        }
    }
    return removed;
}

export async function speedFile(name: string): Promise<string> {
    return (
        (await measurementFile(placeOrRefuse(), name)) ??
        throwProblem(ProblemCode.NotFound, {})
    );
}
