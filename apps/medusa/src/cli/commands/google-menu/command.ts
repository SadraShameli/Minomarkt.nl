import type { MedusaContainer } from '@medusajs/framework/types';
import { amountText } from '@minomarkt/shared/amounts';
import {
    ActionResult,
    StaffAction,
} from '@minomarkt/shared/values/staff-actions';
import { defineCommand } from 'citty';

import { logWork } from '~/cli/log-work';
import { ui } from '~/cli/ui';
import { change, CHANGE_ARGS, NoInput, type StaffContext } from '~/cli/work';
import type { GoogleMenu, GoogleMenuItem } from '~/workflows/google/build-menu';
import { NANOS_PER_CENT } from '~/workflows/google/menu-price';
import {
    type MenuRun,
    MenuRunState,
    menuRunText,
} from '~/workflows/google/menu-run';
import { syncGoogleMenu } from '~/workflows/google/sync-google-menu';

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

function sendAndLog(context: StaffContext): Promise<MenuRun> {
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

export const command = defineCommand({
    args: CHANGE_ARGS,
    meta: { description: 'Send the menu to Google now', name: 'google-menu' },
    run: ({ args }) =>
        change(args, {
            action: StaffAction.JobRun,
            input: NoInput,
            preview: async (scope) => {
                const run = await runMenu(scope, true);
                if (run.state !== MenuRunState.Preview) {
                    throw new Error(menuRunText(run));
                }
                ui.lines([menuRunText(run), '', ...menuLines(run.menu)]);
            },
            run: async (context) => {
                const run = await sendAndLog(context);
                if (run.state !== MenuRunState.Sent) {
                    throw new Error(menuRunText(run));
                }
                ui.lines([menuRunText(run)]);
            },
        }),
});
