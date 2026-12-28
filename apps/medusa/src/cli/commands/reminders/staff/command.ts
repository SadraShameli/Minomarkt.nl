import { AlertKind } from '@minomarkt/shared/values/message-kinds';
import { StaffAction } from '@minomarkt/shared/values/staff-actions';
import { defineCommand } from 'citty';

import { numbersOf } from '~/cli/order-number';
import { startJob } from '~/cli/start-job';
import { ui } from '~/cli/ui';
import { change, CHANGE_ARGS, NoInput } from '~/cli/work';
import { config, findOrderAlerts } from '~/jobs/order-alerts';

export const command = defineCommand({
    args: CHANGE_ARGS,
    meta: {
        description: 'Tell the team which orders are almost or already late',
        name: 'staff',
    },
    run: ({ args }) =>
        change(args, {
            action: StaffAction.JobRun,
            input: NoInput,
            preview: async (scope) => {
                const alerts = await findOrderAlerts(scope);
                const lineOf = async (kind: AlertKind, text: string) => {
                    const numbers = await numbersOf(
                        scope,
                        alerts
                            .filter((alert) => alert.kind === kind)
                            .map(({ subject }) => subject.id),
                    );
                    return `${text}: ${numbers.join(', ') || 'geen'}.`;
                };
                ui.lines(
                    await Promise.all([
                        lineOf(AlertKind.OrderDue, 'Bijna tijd'),
                        lineOf(AlertKind.OrderOverdue, 'Over de tijd'),
                    ]),
                );
            },
            run: (context) => startJob(context, config.name),
        }),
});
