import { randomUUID } from 'node:crypto';

import type { MedusaContainer } from '@medusajs/framework/types';
import { Channel } from '@minomarkt/shared/values/people';
import {
    ActionResult,
    StaffAction,
} from '@minomarkt/shared/values/staff-actions';

import { writeLog } from '../../modules/staff/access/log.ts';
import type {
    GoogleMenu,
    GoogleMenuItem,
} from '../../workflows/google/build-menu.ts';
import { NANOS_PER_CENT } from '../../workflows/google/menu-price.ts';
import {
    type MenuRun,
    MenuRunState,
    menuRunText,
} from '../../workflows/google/menu-run.ts';
import { syncGoogleMenu } from '../../workflows/google/sync-google-menu.ts';
import {
    actorFrom,
    type CommandContext,
    defineCommand,
    defineWork,
    NoInput,
    WITHOUT_WORD,
} from '../shop-runner/define-command.ts';

const SUBJECT = 'google-menu';

type Option = Pick<GoogleMenuItem, 'attributes' | 'labels'>;

function optionText({ attributes: { price }, labels: [label] }: Option): string {
    const cents = String(price.nanos / NANOS_PER_CENT).padStart(2, '0');
    return `${label.displayName}: € ${price.units},${cents}`;
}

function menuLines({ labels: [title], sections, sourceUrl }: GoogleMenu) {
    return [
        `${title.displayName} (${sourceUrl})`,
        ...sections.flatMap(({ items, labels: [section] }) => [
            '',
            section.displayName,
            ...items.flatMap((item) => [
                `  ${optionText(item)}`,
                ...(item.options ?? []).map(
                    (option) => `    ${optionText(option)}`,
                ),
            ]),
        ]),
    ];
}

async function runMenu(
    scope: MedusaContainer,
    previewOnly: boolean,
): Promise<MenuRun> {
    const { result } = await syncGoogleMenu(scope).run({
        input: { previewOnly },
    });
    return result;
}

async function sendAndLog(context: CommandContext): Promise<MenuRun> {
    const { scope } = context;
    const person = actorFrom(context);
    let result: ActionResult = ActionResult.Failed;
    try {
        const run = await runMenu(scope, false);
        if (run.state === MenuRunState.Sent) {
            result = ActionResult.Done;
        }
        return run;
    } finally {
        await writeLog(scope, {
            action: StaffAction.JobRun,
            channel: Channel.System,
            details: {},
            key: randomUUID(),
            person,
            result,
            subject: SUBJECT,
        });
    }
}

export default defineCommand({
    summary: 'Menukaart bij Google',
    works: {
        [WITHOUT_WORD]: defineWork({
            action: StaffAction.JobRun,
            changes: true,
            input: NoInput,
            run: async (context) => {
                const run = await sendAndLog(context);
                if (run.state !== MenuRunState.Sent) {
                    throw new Error(menuRunText(run));
                }
                return { lines: [menuRunText(run)] };
            },
            summary: 'Zet de menukaart nu bij Google',
            test: async ({ scope }) => {
                const run = await runMenu(scope, true);
                if (run.state !== MenuRunState.Preview) {
                    throw new Error(menuRunText(run));
                }
                return { lines: [menuRunText(run), '', ...menuLines(run.menu)] };
            },
        }),
    },
});
