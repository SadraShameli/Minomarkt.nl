import type { MedusaContainer } from '@medusajs/framework/types';
import { dayOf, momentOf } from '@minomarkt/shared/dates';
import { PointsKind } from '@minomarkt/shared/values/order';
import { Channel } from '@minomarkt/shared/values/people';
import {
    ActionResult,
    SettingGroup,
    StaffAction,
} from '@minomarkt/shared/values/staff-actions';
import { z } from 'zod';

import { POINTS_MODULE } from '../../modules/points/index.ts';
import { balanceOf } from '../../modules/points/lots.ts';
import type { PointsService } from '../../modules/points/service.ts';
import { logView } from '../../modules/staff/access/log.ts';
import { readSettings } from '../../modules/system/settings/read.ts';
import {
    correctPointsNow,
    isReferenceBooked,
    planCorrection,
    PointsCorrection,
} from '../../workflows/customers/correct-points.ts';
import {
    expireAllPoints,
    type NightOfPoints,
} from '../../workflows/customers/expire-points.ts';
import { findAccountId } from '../../workflows/customers/read/find-account.ts';
import { readCustomersWithPoints } from '../../workflows/customers/read/points-balances.ts';
import {
    pointsNeverExpire,
    PointsQuestion,
    readPointsFigures,
} from '../../workflows/reports/read/points.ts';
import {
    actorFrom,
    defineCommand,
    defineWork,
    NoInput,
    personFrom,
} from '../shop-runner/define-command.ts';
import { logWork } from '../shop-runner/log-work.ts';
import { reportLines } from '../shop-runner/report-lines.ts';

const EXPIRE_SUBJECT = 'expire-points';
const FIGURES_SCREEN = 'points-figures';
const LONGEST_REFERENCE = 100;
const MIDNIGHT = '00:00';
const ALREADY_BOOKED =
    'Deze referentie is al geboekt. Er wordt niets dubbel geboekt.';

const CorrectInput = z
    .strictObject({
        customer: z.string().trim().min(1),
        points: z.coerce.number().pipe(PointsCorrection.shape.points),
        reason: PointsCorrection.shape.reason,
        reference: z.string().trim().min(1).max(LONGEST_REFERENCE).optional(),
    })
    .transform(({ customer, points, reason, reference }) => ({
        correction: PointsCorrection.parse({ points, reason }),
        customer,
        reference,
    }));

async function requireAccountId(
    scope: MedusaContainer,
    customer: string,
): Promise<string> {
    const customerId = await findAccountId(scope, customer);
    if (customerId === null) {
        throw new Error('Er is geen klantaccount met dit nummer of adres.');
    }
    return customerId;
}

function pointsOf(scope: MedusaContainer): PointsService {
    return scope.resolve<PointsService>(POINTS_MODULE);
}

async function countExpiring(scope: MedusaContainer) {
    const settings = await readSettings(SettingGroup.Points, { fresh: true });
    if (pointsNeverExpire(settings)) {
        return null;
    }
    const now = new Date();
    let customers = 0;
    let points = 0;
    for (const customerId of await readCustomersWithPoints(scope)) {
        const expiring = await pointsOf(scope).expiringBy(
            customerId,
            now,
            settings,
        );
        if (expiring > 0) {
            customers += 1;
            points += expiring;
        }
    }
    return { customers, points };
}

async function readExpiredToday(scope: MedusaContainer): Promise<string> {
    const entries = await pointsOf(scope).listPointsEntries({
        created_at: { $gte: momentOf(dayOf(new Date()), MIDNIGHT) },
        kind: PointsKind.Expired,
    });
    const customers = new Set(entries.map((entry) => entry.customer_id));
    return `Vandaag zijn ${Math.abs(balanceOf(entries))} punten van ${customers.size} klanten vervallen.`;
}

function hasFaults(night: NightOfPoints): boolean {
    return night.customersFailed > 0 || night.ordersFailed > 0;
}

export default defineCommand({
    summary: 'Mino Punten',
    works: {
        correct: defineWork({
            action: StaffAction.PointsCorrect,
            changes: true,
            input: CorrectInput,
            run: async (context, { correction, customer, reference }) => {
                const { scope } = context;
                const corrected = await correctPointsNow(
                    scope,
                    { channel: Channel.System, person: personFrom(context) },
                    await requireAccountId(scope, customer),
                    correction,
                    reference,
                );
                return {
                    lines: [
                        corrected === null
                            ? ALREADY_BOOKED
                            : `Het saldo is aangepast. Het nieuwe saldo is ${corrected.balance} punten.`,
                    ],
                };
            },
            summary:
                'Corrigeert punten: customer=<klantnummer of e-mailadres> points= reason= [reference=, dezelfde wordt nooit twee keer geboekt]',
            test: async ({ scope }, { correction, customer, reference }) => {
                const customerId = await requireAccountId(scope, customer);
                if (
                    reference !== undefined &&
                    (await isReferenceBooked(scope, reference))
                ) {
                    return { lines: [ALREADY_BOOKED] };
                }
                const { lines } = await planCorrection(
                    scope,
                    customerId,
                    correction,
                );
                return { lines };
            },
        }),
        expire: defineWork({
            action: StaffAction.JobRun,
            changes: true,
            input: NoInput,
            run: async (context) => {
                const { scope } = context;
                const night = await logWork(
                    context,
                    EXPIRE_SUBJECT,
                    () => expireAllPoints(scope),
                    (done) =>
                        hasFaults(done)
                            ? ActionResult.Failed
                            : ActionResult.Done,
                );
                const expired = await readExpiredToday(scope);
                if (hasFaults(night)) {
                    throw new Error(
                        `${expired} Bij ${night.customersFailed} klanten en ${night.ordersFailed} bestellingen is het mislukt. De volgende keer probeert het opnieuw.`,
                    );
                }
                return {
                    lines: [
                        expired,
                        `Nagekeken: ${night.customers} klanten en ${night.orders} bestellingen.`,
                    ],
                };
            },
            summary: 'Laat verlopen punten nu vervallen, zoals elke nacht',
            test: async ({ scope }) => {
                const expiring = await countExpiring(scope);
                return {
                    lines: [
                        expiring === null
                            ? 'Mino Punten vervallen nu niet.'
                            : `${expiring.points} punten van ${expiring.customers} klanten zouden nu vervallen.`,
                        'Ook de punten van bestellingen van de laatste 7 dagen worden nagekeken.',
                    ],
                };
            },
        }),
        figures: defineWork({
            action: StaffAction.PointsCorrect,
            changes: false,
            input: PointsQuestion.strict(),
            run: async (context, question) => {
                const { scope } = context;
                const person = actorFrom(context);
                await logView(scope, {
                    channel: Channel.System,
                    person,
                    screen: FIGURES_SCREEN,
                    subject: FIGURES_SCREEN,
                });
                return {
                    lines: reportLines(
                        await readPointsFigures(scope, question),
                    ),
                };
            },
            summary:
                'Toont gespaarde, ingewisselde en vervallen punten en de saldi: [days=30]',
        }),
    },
});
