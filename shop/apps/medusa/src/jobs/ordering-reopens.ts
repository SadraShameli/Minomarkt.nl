import type { MedusaContainer } from '@medusajs/framework/types';
import { AlertKind } from '@minomarkt/shared/values/message-kinds';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';

import { defineJob, type JobResult } from '~/lib/jobs/run-job';
import { comingOpening } from '~/modules/system/settings/coming-opening';
import { readSettings } from '~/modules/system/settings/read';
import { raiseAlertAlone } from '~/workflows/messages/raise-alert';

export async function tellOrderingIsStillOff(
    scope: MedusaContainer,
): Promise<JobResult> {
    const ordering = await readSettings(SettingGroup.Ordering, {
        fresh: true,
    });
    const { enabled, reopensAt } = ordering;
    if (enabled || reopensAt === null || comingOpening(ordering) !== null) {
        return { alerts: 0 };
    }
    await raiseAlertAlone(scope).run({
        input: {
            kind: AlertKind.OrderingStillOff,
            subject: {
                event: reopensAt,
                id: SettingGroup.Ordering,
                type: 'settings',
            },
            values: { alert: AlertKind.OrderingStillOff, reopensAt },
        },
    });
    return { alerts: 1 };
}

const orderingReopens = defineJob({
    name: 'ordering-reopens',
    times: '* * * * *',
    work: tellOrderingIsStillOff,
});

export default orderingReopens;

export const config = orderingReopens.config;
