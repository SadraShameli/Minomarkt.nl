import { CHAT_MESSAGES } from '@minomarkt/emails';
import { writePlain } from '@minomarkt/emails/chat/markup';
import { reportSections } from '@minomarkt/emails/chat/report';
import type { MedusaContainer } from '@medusajs/framework/types';
import type { ReportView } from '@minomarkt/shared/shapes/report';
import { ReportKind } from '@minomarkt/shared/values/message-kinds';
import { StaffAction } from '@minomarkt/shared/values/staff-actions';

import { readOpenChats } from '../../workflows/messages/open-chats.ts';
import { chatsForAudience } from '../../workflows/messages/raise-alert.ts';
import { readEveningReport } from '../../workflows/reports/read/evening.ts';
import { readMorningReport } from '../../workflows/reports/read/morning.ts';
import {
    type CommandAnswer,
    type CommandWork,
    defineCommand,
    defineWork,
    NoInput,
} from '../shop-runner/define-command.ts';
import { startJob } from '../shop-runner/start-job.ts';

const ALL_ROWS = Number.MAX_SAFE_INTEGER;

interface DailyReport {
    readonly job: string;
    readonly kind: ReportKind;
    readonly read: (scope: MedusaContainer) => Promise<ReportView>;
    readonly summary: string;
}

async function readReceivers(
    scope: MedusaContainer,
    kind: ReportKind,
): Promise<string> {
    const chats = await chatsForAudience(
        scope,
        await readOpenChats(scope),
        CHAT_MESSAGES.find(kind).audience,
    );
    return chats.length === 0
        ? 'Er is geen chat die dit rapport krijgt.'
        : `Dit rapport zou gaan naar: ${chats.map(({ label }) => label).join(', ')}.`;
}

async function showReport(
    scope: MedusaContainer,
    { kind, read }: DailyReport,
): Promise<CommandAnswer> {
    const [receivers, view] = await Promise.all([
        readReceivers(scope, kind),
        read(scope),
    ]);
    const { sections } = reportSections(view, 1, ALL_ROWS);
    const text = writePlain([{ lines: [view.title] }, ...sections]);
    return { lines: [receivers, '', ...text.split('\n')] };
}

function dailyReport(report: DailyReport): CommandWork {
    return defineWork({
        action: StaffAction.JobRun,
        changes: true,
        input: NoInput,
        run: (context) => startJob(context, report.job),
        summary: report.summary,
        test: ({ scope }) => showReport(scope, report),
    });
}

export default defineCommand({
    summary: 'Rapporten',
    works: {
        evening: dailyReport({
            job: 'evening-report',
            kind: ReportKind.Evening,
            read: readEveningReport,
            summary: 'Stuurt het dagrapport naar de chats, één keer per dag',
        }),
        morning: dailyReport({
            job: 'morning-report',
            kind: ReportKind.Morning,
            read: readMorningReport,
            summary: 'Stuurt het ochtendrapport naar de chats, één keer per dag',
        }),
    },
});
