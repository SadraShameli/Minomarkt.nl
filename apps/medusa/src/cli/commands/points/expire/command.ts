import type { MedusaContainer } from '@medusajs/framework/types';
import { dayOf, momentOf } from '@minomarkt/shared/dates';
import { PointsKind } from '@minomarkt/shared/values/order';
import {
    ActionResult,
    SettingGroup,
    StaffAction,
} from '@minomarkt/shared/values/staff-actions';
import { defineCommand } from 'citty';

import { logWork } from '~/cli/log-work';
import { ui } from '~/cli/ui';
import { change, CHANGE_ARGS, NoInput } from '~/cli/work';
import { POINTS_MODULE } from '~/modules/points/index';
import { balanceOf } from '~/modules/points/lots';
import type { PointsService } from '~/modules/points/service';
import { readSettings } from '~/modules/system/settings/read';
import {
    expireAllPoints,
    type NightOfPoints,
} from '~/workflows/customers/expire-points';
import { readCustomersWithPoints } from '~/workflows/customers/read/points-list';
import { pointsNeverExpire } from '~/workflows/reports/read/points';

const SUBJECT = 'expire-points';
const MIDNIGHT = '00:00';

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
        if (expiring <= 0) {
            continue;
        }
        customers += 1;
        points += expiring;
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

export const command = defineCommand({
    args: CHANGE_ARGS,
    meta: {
        description: 'Let old points expire now, as every night',
        name: 'expire',
    },
    run: ({ args }) =>
        change(args, {
            action: StaffAction.JobRun,
            input: NoInput,
            preview: async (scope) => {
                const expiring = await countExpiring(scope);
                ui.lines([
                    expiring === null
                        ? 'Mino Punten vervallen nu niet.'
                        : `${expiring.points} punten van ${expiring.customers} klanten zouden nu vervallen.`,
                    'Ook de punten van bestellingen van de laatste 7 dagen worden nagekeken.',
                ]);
            },
            run: async (context) => {
                const { scope } = context;
                const night = await logWork(
                    context,
                    SUBJECT,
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
                ui.lines([
                    expired,
                    `Nagekeken: ${night.customers} klanten en ${night.orders} bestellingen.`,
                ]);
            },
        }),
});
