import type { MedusaContainer } from '@medusajs/framework/types';
import { amountText } from '@minomarkt/shared/amounts';
import {
    ActionResult,
    StaffAction,
} from '@minomarkt/shared/values/staff-actions';

import type { GoogleMenu, GoogleMenuItem } from '~/workflows/google/build-menu';
import { NANOS_PER_CENT } from '~/workflows/google/menu-price';
import {
    type MenuRun,
    MenuRunState,
    menuRunText,
} from '~/workflows/google/menu-run';
import { syncGoogleMenu } from '~/workflows/google/sync-google-menu';

import {
    type CommandContext,
    defineCommand,
    defineWork,
    NoInput,
    WITHOUT_WORD,
} from '../shop-runner/define-command.ts';
import { logWork } from '../shop-runner/log-work.ts';

const CENTS_IN_EURO = 100;
const SUBJECT = 'google-menu';

type Option = Pick<GoogleMenuItem, 'attributes' | 'labels'>;

function optionText({
    attributes: { price },
    labels: [label],
}: Option): string {
    const cents =
        Number(price.units) * CENTS_IN_EURO + price.nanos / NANOS_PER_CENT;
    return `${label.displayName}: ${amountText(cents)}`;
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

function sendAndLog(context: CommandContext): Promise<MenuRun> {
    return logWork(
        context,
        SUBJECT,
        () => runMenu(context.scope, false),
        ({ state }) =>
            state === MenuRunState.Sent
                ? ActionResult.Done
                : ActionResult.Failed,
    );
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
                return {
                    lines: [menuRunText(run), '', ...menuLines(run.menu)],
                };
            },
        }),
    },
});
