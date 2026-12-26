import { dayOf } from '@minomarkt/shared/dates';
import { ReportKind } from '@minomarkt/shared/values/message-kinds';

import { defineJob } from '../lib/jobs/run-job.ts';
import { readEveningReport } from '../workflows/reports/read/evening.ts';
import { sendReport } from '../workflows/reports/send-report.ts';

const eveningReport = defineJob({
    name: 'evening-report',
    times: '21:00',
    work: async (scope) => {
        const now = new Date();
        const chats = await sendReport(scope, {
            day: dayOf(now),
            kind: ReportKind.Evening,
            read: () => readEveningReport(scope, now),
        });
        return { chats };
    },
});

export default eveningReport;

export const config = eveningReport.config;
