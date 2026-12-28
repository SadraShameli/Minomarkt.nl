import { ReportKind } from '@minomarkt/shared/values/message-kinds';
import { defineCommand } from 'citty';

import { sendReport } from '~/cli/commands/report/send-report';
import { CHANGE_ARGS } from '~/cli/work';
import { readEveningReport } from '~/workflows/reports/read/evening';

export const command = defineCommand({
    args: CHANGE_ARGS,
    meta: {
        description: 'Send the evening report to the chats, once a day',
        name: 'evening',
    },
    run: ({ args }) =>
        sendReport(args, {
            job: 'evening-report',
            kind: ReportKind.Evening,
            read: readEveningReport,
        }),
});
