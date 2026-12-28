import { Channel } from '@minomarkt/shared/values/people';
import { StaffAction } from '@minomarkt/shared/values/staff-actions';
import { defineCommand } from 'citty';

import { reportLines } from '~/cli/report-lines';
import { FORMAT_ARGS, ui } from '~/cli/ui';
import { PERSON_ARGS, showPersonal } from '~/cli/work';
import { actorOf, logView } from '~/modules/staff/access/log';
import {
    PointsQuestion,
    readPointsFigures,
} from '~/workflows/reports/read/points';

const SCREEN = 'points-figures';

export const command = defineCommand({
    args: {
        ...FORMAT_ARGS,
        ...PERSON_ARGS,
        days: { description: 'Number of days, usually 30', type: 'string' },
    },
    meta: {
        description: 'Show earned, spent and expired points and the balances',
        name: 'figures',
    },
    run: ({ args }) =>
        showPersonal(args, {
            action: StaffAction.PointsCorrect,
            input: PointsQuestion,
            run: async ({ person, scope }, question) => {
                await logView(scope, {
                    channel: Channel.System,
                    person: actorOf(person),
                    screen: SCREEN,
                    subject: SCREEN,
                });
                ui.lines(
                    reportLines(await readPointsFigures(scope, question)),
                    args.format,
                );
            },
        }),
});
