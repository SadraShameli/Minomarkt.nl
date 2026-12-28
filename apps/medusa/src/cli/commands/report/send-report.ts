import type { MedusaContainer } from '@medusajs/framework/types';
import { CHAT_MESSAGES } from '@minomarkt/emails';
import type { ReportView } from '@minomarkt/shared/shapes/report';
import type { ReportKind } from '@minomarkt/shared/values/message-kinds';
import { StaffAction } from '@minomarkt/shared/values/staff-actions';

import { reportLines } from '~/cli/report-lines';
import { startJob } from '~/cli/start-job';
import { ui } from '~/cli/ui';
import { change, NoInput } from '~/cli/work';
import { readOpenChats } from '~/workflows/messages/open-chats';
import { chatsForAudience } from '~/workflows/messages/raise-alert';

interface DailyReport {
    readonly job: string;
    readonly kind: ReportKind;
    readonly read: (scope: MedusaContainer) => Promise<ReportView>;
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

export function sendReport(
    flags: Parameters<typeof change>[0],
    { job, kind, read }: DailyReport,
): Promise<void> {
    return change(flags, {
        action: StaffAction.JobRun,
        input: NoInput,
        preview: async (scope) => {
            const [receivers, view] = await Promise.all([
                readReceivers(scope, kind),
                read(scope),
            ]);
            ui.lines([receivers, '', ...reportLines(view)]);
        },
        run: (context) => startJob(context, job),
    });
}
