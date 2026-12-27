import { randomUUID } from 'node:crypto';

import type { MedusaContainer } from '@medusajs/framework/types';
import {
    createStep,
    createWorkflow,
    StepResponse,
    transform,
    type WorkflowData,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import { ProblemCode } from '@minomarkt/shared/problems';
import { Id } from '@minomarkt/shared/shapes/basics';
import type { StaffPerson } from '@minomarkt/shared/shapes/staff';
import { PaperLayout } from '@minomarkt/shared/values/order';
import { Channel } from '@minomarkt/shared/values/people';
import {
    ActionResult,
    StaffAction,
} from '@minomarkt/shared/values/staff-actions';
import { z } from 'zod';

import { throwProblem } from '~/lib/problem';
import type { NewStation } from '~/modules/printing/service';
import { hashSecret, makeSecret } from '~/modules/printing/stations';
import {
    askConfirmation,
    useConfirmation,
} from '~/modules/staff/access/confirm';
import { actorOf, type StaffActor } from '~/modules/staff/access/log';

import { logAction } from '../access/log-action.ts';
import { orRefuse } from '../orders/staff-step.ts';
import { stopJobsOfStation } from './handle-print-job.ts';
import { printingOf } from './print-settings.ts';

const LONGEST_NAME = 80;

const PAPER_NAMES = {
    [PaperLayout.A4]: 'A4',
    [PaperLayout.Thermal]: '80 mm',
} as const satisfies Readonly<Record<PaperLayout, string>>;

export const StationWork = {
    Pair: 'pair',
    Withdraw: 'withdraw',
} as const;

export type StationWork = (typeof StationWork)[keyof typeof StationWork];

export const PairStationBody = z.object({
    name: z.string().trim().min(1).max(LONGEST_NAME),
    paper: z.enum(PaperLayout),
});
export type PairStationBody = z.infer<typeof PairStationBody>;

const StationToWithdraw = z.object({ stationId: Id });

interface SaveStationInput {
    readonly actor: StaffActor;
    readonly channel: Channel;
    readonly key: string;
    readonly station: NewStation;
    readonly work: StationWork;
}

type SavedStation = Pick<SaveStationInput, 'station' | 'work'>;

const saveStationStep = createStep(
    'save-print-station',
    async ({ station, work }: SaveStationInput, { container }) => {
        const printing = printingOf(container);
        const saved: SavedStation = { station, work };
        if (work === StationWork.Pair) {
            await printing.addStation(station);
            return new StepResponse({ id: station.id }, saved);
        }
        const withdrawn = await printing.withdrawStation(station.id);
        return withdrawn
            ? new StepResponse({ id: station.id }, saved)
            : throwProblem(ProblemCode.AlreadyDone, {
                  at: null,
                  person: null,
                  state: null,
              });
    },
    async (undo, { container }) => {
        if (!undo) {
            return;
        }
        const printing = printingOf(container);
        if (undo.work === StationWork.Pair) {
            await printing.deletePrintStations(undo.station.id);
            return;
        }
        await printing.updatePrintStations({
            id: undo.station.id,
            key_hash: undo.station.keyHash,
            on: true,
        });
    },
);

export const saveStation = createWorkflow(
    'save-station',
    (input: WorkflowData<SaveStationInput>) => {
        const station = saveStationStep(input);
        logAction(
            transform({ input }, ({ input: asked }) => ({
                action: StaffAction.PrintStation,
                channel: asked.channel,
                details: { paper: asked.station.paper, work: asked.work },
                key: asked.key,
                person: asked.actor,
                result: ActionResult.Done,
                subject: asked.station.id,
            })),
        );
        return new WorkflowResponse(station);
    },
);

export interface PairedStation {
    readonly key: string;
    readonly station: { readonly id: string; readonly name: string };
}

const ACT = {
    action: StaffAction.PrintStation,
    channel: Channel.Dashboard,
} as const;

function readConfirmed(
    scope: MedusaContainer,
    person: StaffPerson,
    confirmation: string,
): Promise<unknown> {
    return useConfirmation(scope, person, confirmation, ACT);
}

export async function askToPair(
    scope: MedusaContainer,
    person: StaffPerson,
    { name, paper }: PairStationBody,
): Promise<never> {
    return askConfirmation(
        scope,
        person,
        ACT.action,
        { name, paper },
        [
            `Je koppelt het printerstation ${name} voor ${PAPER_NAMES[paper]}.`,
            'De sleutel zie je daarna één keer.',
        ],
        { subject: null },
    );
}

export async function pairStation(
    scope: MedusaContainer,
    person: StaffPerson,
    confirmation: string,
): Promise<PairedStation> {
    const { name, paper } = PairStationBody.parse(
        await readConfirmed(scope, person, confirmation),
    );
    const actor = actorOf(person);
    const key = makeSecret();
    const id = randomUUID();
    await orRefuse(scope, { ...ACT, actor, subject: null }, () =>
        saveStation(scope).run({
            input: {
                actor,
                channel: ACT.channel,
                key: id,
                station: { id, keyHash: hashSecret(key), name, paper },
                work: StationWork.Pair,
            },
        }),
    );
    return { key, station: { id, name } };
}

async function findStation(scope: MedusaContainer, id: string) {
    const [station] = await printingOf(scope).listPrintStations(
        { id, on: true },
        { take: 1 },
    );
    return station ?? throwProblem(ProblemCode.NotFound, {});
}

export async function askToWithdraw(
    scope: MedusaContainer,
    person: StaffPerson,
    stationId: string,
): Promise<never> {
    const { id, name } = await findStation(scope, stationId);
    return askConfirmation(
        scope,
        person,
        ACT.action,
        { stationId: id },
        [
            `De sleutel van ${name} werkt daarna meteen niet meer.`,
            'Was dit het standaardstation, dan stopt ook het automatisch vrijgeven.',
        ],
        { subject: id },
    );
}

export async function withdrawStation(
    scope: MedusaContainer,
    person: StaffPerson,
    stationId: string,
    confirmation: string,
): Promise<void> {
    const confirmed = StationToWithdraw.parse(
        await readConfirmed(scope, person, confirmation),
    );
    const actor = actorOf(person);
    await orRefuse(scope, { ...ACT, actor, subject: stationId }, async () => {
        if (confirmed.stationId !== stationId) {
            throwProblem(ProblemCode.NotAllowed, {});
        }
        const { id, key_hash, name, paper } = await findStation(
            scope,
            stationId,
        );
        await saveStation(scope).run({
            input: {
                actor,
                channel: ACT.channel,
                key: randomUUID(),
                station: { id, keyHash: key_hash, name, paper },
                work: StationWork.Withdraw,
            },
        });
        await stopJobsOfStation(scope, id);
    });
}
