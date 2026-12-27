import { ReportKind } from '@minomarkt/shared/values/message-kinds';
import { defineCommand } from 'citty';

import { sendReport } from '~/cli/commands/report/send-report';
import { CHANGE_ARGS } from '~/cli/work';
import { readMorningReport } from '~/workflows/reports/read/morning';

export const command = defineCommand({
    args: CHANGE_ARGS,
    meta: {
        description: 'Send the morning report to the chats, once a day',
        name: 'morning',
    },
    run: ({ args }) =>
        sendReport(args, {
            job: 'morning-report',
            kind: ReportKind.Morning,
            read: readMorningReport,
        }),
});
