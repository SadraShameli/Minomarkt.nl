import { dayOf } from '@minomarkt/shared/dates';
import { ReportKind } from '@minomarkt/shared/values/message-kinds';

import { defineJob } from '../lib/jobs/run-job.ts';
import { readMorningReport } from '../workflows/reports/read/morning.ts';
import { sendReport } from '../workflows/reports/send-report.ts';

const morningReport = defineJob({
    name: 'morning-report',
    times: '09:00',
    work: async (scope) => {
        const now = new Date();
        const chats = await sendReport(scope, {
            day: dayOf(now),
            kind: ReportKind.Morning,
            read: () => readMorningReport(scope, now),
        });
        return { chats };
    },
});

export default morningReport;

export const config = morningReport.config;
