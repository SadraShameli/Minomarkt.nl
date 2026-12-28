import type { MedusaContainer } from '@medusajs/framework/types';
import {
    createStep,
    createWorkflow,
    StepResponse,
    transform,
    type WorkflowData,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import { fromPerson } from '@minomarkt/emails/lib/dutch';
import { dayOf, momentOf } from '@minomarkt/shared/dates';
import { dayText } from '@minomarkt/shared/format';
import { DetailFault, ProblemCode } from '@minomarkt/shared/problems';
import { ActionKey, Day, Id, Moment } from '@minomarkt/shared/shapes/basics';
import { LONGEST_SHORT_REASON } from '@minomarkt/shared/values/lengths';
import { PointsExpiry } from '@minomarkt/shared/values/order';
import { ActorKind } from '@minomarkt/shared/values/people';
import {
    ActionResult,
    SettingGroup,
    StaffAction,
} from '@minomarkt/shared/values/staff-actions';
import { z } from 'zod';

import { pointsText } from '~/lib/count-text';
import { allInOrder } from '~/lib/do-each';
import { throwProblem } from '~/lib/problem';
import { POINTS_MODULE } from '~/modules/points/index';
import type { PointsService } from '~/modules/points/service';
import { askOrRun, type Confirmed } from '~/modules/staff/access/ask-or-run';
import { actorOf } from '~/modules/staff/access/log';
import { logFault, type StaffAct } from '~/modules/staff/access/log-fault';
import { readSettings } from '~/modules/system/settings/read';
import { logAction } from '~/workflows/access/log-action';

import { findOwnOrder } from './find-own-order';
import { toFoundPerson } from './read/find-people';
import { readPersonRow } from './read/person-rows';

const MOST_POINTS = 100_000;

export const PointsCorrection = z.strictObject({
    expiresOn: Day.nullable().default(null),
    order: Id.nullable().default(null),
    points: z
        .int()
        .min(-MOST_POINTS)
        .max(MOST_POINTS)
        .refine((points) => points !== 0),
    reason: z.string().trim().min(1).max(LONGEST_SHORT_REASON),
});

export type PointsCorrection = z.infer<typeof PointsCorrection>;

export const AskedCorrection = PointsCorrection.extend({
    key: ActionKey.default(() => crypto.randomUUID()),
});

type AskedCorrection = z.infer<typeof AskedCorrection>;

const PreparedCorrection = z.object({
    customerId: Id,
    expiresAt: Moment.nullable(),
    key: z.string(),
    orderId: Id.nullable(),
    points: z.int(),
    reason: z.string(),
});

type PreparedCorrection = z.infer<typeof PreparedCorrection>;

type CorrectPointsInput = PreparedCorrection & StaffAct;

export interface CorrectedPoints {
    readonly balance: number;
}

export interface PlannedCorrection {
    readonly content: PreparedCorrection;
    readonly lines: readonly string[];
}

const correctStep = createStep(
    'correct-points',
    async (input: CorrectPointsInput, { container }) => {
        const { customerId, expiresAt, key, orderId } = input;
        const points = container.resolve<PointsService>(POINTS_MODULE);
        const [known] = await points.listPointsEntries({ key }, { take: 1 });
        await points.add(container, {
            customerId,
            expiresAt: expiresAt === null ? null : new Date(expiresAt),
            key,
            orderId,
            person: input.person.id,
            points: input.points,
            reason: input.reason,
        });
        const { balance } = await points.readBalance(customerId);
        return new StepResponse(
            { balance },
            known ? null : { customerId, key },
        );
    },
    async (booked, { container }) => {
        if (booked) {
            await container
                .resolve<PointsService>(POINTS_MODULE)
                .takeBack(container, booked);
        }
    },
);

const correctPoints = createWorkflow(
    'correct-points',
    (input: WorkflowData<CorrectPointsInput>) => {
        const corrected = correctStep(input);
        logAction(
            transform({ corrected, input }, (given) => ({
                action: StaffAction.PointsCorrect,
                channel: given.input.channel,
                details: {
                    balance: given.corrected.balance,
                    points: given.input.points,
                    ...(given.input.orderId !== null && {
                        orderId: given.input.orderId,
                    }),
                },
                key: given.input.key,
                person: actorOf(given.input.person),
                result: ActionResult.Done,
                subject: given.input.customerId,
            })),
        );
        return new WorkflowResponse(corrected);
    },
);

function refuseField(field: keyof PointsCorrection): never {
    return throwProblem(ProblemCode.DetailsMissing, {
        fields: [{ fault: DetailFault.Invalid, field }],
    });
}

export function expiryOfCorrection(
    { expiresOn, points }: Pick<PointsCorrection, 'expiresOn' | 'points'>,
    now: Date,
): Date | null {
    if (expiresOn === null) {
        return null;
    }
    return points > 0 && expiresOn > dayOf(now)
        ? momentOf(expiresOn, '00:00')
        : refuseField('expiresOn');
}

async function readAccountName(
    scope: MedusaContainer,
    customerId: string,
): Promise<string> {
    const row = await readPersonRow(scope, customerId);
    const person = row && toFoundPerson(row);
    if (
        person?.kind !== ActorKind.Customer ||
        person.customerId !== customerId
    ) {
        return throwProblem(ProblemCode.NotFound, {});
    }
    const { email, firstName, lastName } = person.contact;
    return [firstName, lastName].filter(Boolean).join(' ') || (email ?? '');
}

async function describeExpiry(expiresOn: Day | null): Promise<string[]> {
    if (expiresOn === null) {
        return [];
    }
    const { enabled, expiry } = await readSettings(SettingGroup.Points);
    return [
        `Deze punten vervallen op ${dayText(expiresOn)}.`,
        ...(enabled && expiry === PointsExpiry.Rolling
            ? []
            : ['Nu staat dit vervallen uit in de instellingen voor punten.']),
    ];
}

export async function planCorrection(
    scope: MedusaContainer,
    customerId: string,
    correction: PointsCorrection,
    key = `correct-points:${crypto.randomUUID()}`,
): Promise<PlannedCorrection> {
    const { points, reason } = correction;
    const expiresAt = expiryOfCorrection(correction, new Date());
    const [name, order, { balance, free }] = await allInOrder([
        readAccountName(scope, customerId),
        correction.order === null
            ? null
            : findOwnOrder(scope, customerId, correction.order),
        scope.resolve<PointsService>(POINTS_MODULE).readBalance(customerId),
    ]);
    if (correction.order !== null && order === null) {
        refuseField('order');
    }
    if (free + points < 0) {
        throwProblem(ProblemCode.PointsTooFew, { balance: Math.max(0, free) });
    }
    return {
        content: {
            customerId,
            expiresAt: expiresAt?.toISOString() ?? null,
            key,
            orderId: order?.id ?? null,
            points,
            reason,
        },
        lines: [
            `Klant: ${fromPerson(name)}.`,
            `Saldo nu: ${pointsText(balance)}.`,
            `Nieuw saldo: ${pointsText(balance + points)}.`,
            `Reden: ${reason}`,
            ...(order ? [`Bestelling: #${order.number}.`] : []),
            ...(await describeExpiry(correction.expiresOn)),
        ],
    };
}

async function askForPoints(
    scope: MedusaContainer,
    customerId: string,
    { key, ...correction }: AskedCorrection,
): Promise<PlannedCorrection | { readonly done: CorrectedPoints }> {
    if (await isReferenceBooked(scope, key)) {
        const { balance } = await scope
            .resolve<PointsService>(POINTS_MODULE)
            .readBalance(customerId);
        return { done: { balance } };
    }
    return planCorrection(scope, customerId, correction, keyOfReference(key));
}

function keyOfReference(reference: string): string {
    return `correct-points:reference:${reference}`;
}

export async function isReferenceBooked(
    scope: MedusaContainer,
    reference: string,
): Promise<boolean> {
    const [booked] = await scope
        .resolve<PointsService>(POINTS_MODULE)
        .listPointsEntries(
            { key: keyOfReference(reference) },
            { select: ['id'], take: 1 },
        );
    return booked !== undefined;
}

export function correctPointsNow(
    scope: MedusaContainer,
    act: StaffAct,
    customerId: string,
    correction: PointsCorrection,
    reference: string = crypto.randomUUID(),
): Promise<CorrectedPoints | null> {
    const about = { action: StaffAction.PointsCorrect, subject: customerId };
    return logFault(scope, act, about, async () => {
        if (await isReferenceBooked(scope, reference)) {
            return null;
        }
        const { content } = await planCorrection(
            scope,
            customerId,
            correction,
            keyOfReference(reference),
        );
        const { result } = await correctPoints(scope).run({
            input: { ...content, ...act },
        });
        return result;
    });
}

export function startCorrectingPoints(
    scope: MedusaContainer,
    act: StaffAct,
    customerId: string,
    body: AskedCorrection | Confirmed,
): Promise<CorrectedPoints> {
    return askOrRun(scope, act, body, {
        action: StaffAction.PointsCorrect,
        ask: (asked) => askForPoints(scope, customerId, asked),
        content: PreparedCorrection.extend({
            customerId: z.literal(customerId),
        }),
        run: async (prepared) => {
            const { result } = await correctPoints(scope).run({
                input: { ...prepared, ...act },
            });
            return result;
        },
        subject: customerId,
    });
}
