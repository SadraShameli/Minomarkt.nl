import { Channel } from '@minomarkt/shared/values/people';
import type { StaffAction } from '@minomarkt/shared/values/staff-actions';
import type { ArgsDef } from 'citty';

import { type Format, FORMAT_ARGS, ui } from '~/cli/ui';
import { change, CHANGE_ARGS, NoInput } from '~/cli/work';
import { COMMANDS } from '~/telegram/command-list';
import { setupScreen } from '~/telegram/commands/webhook';
import { toText } from '~/telegram/screen-text';
import { readSetupPlan, type SetupWork } from '~/telegram/setup';
import { telegramSetup } from '~/workflows/telegram/telegram-setup';

export const SET_UP_ARGS = {
    ...CHANGE_ARGS,
    ...FORMAT_ARGS,
} satisfies ArgsDef;

type SetUpFlags = Parameters<typeof change>[0] & { readonly format: Format };

export function setUp(
    flags: SetUpFlags,
    action: StaffAction,
    work: SetupWork,
): Promise<void> {
    return change(flags, {
        action,
        input: NoInput,
        preview: async (scope) => {
            const plan = await readSetupPlan(scope);
            ui.rows(
                plan.map(({ address, bot, chats }) => ({
                    bot,
                    webadres: address,
                    opdrachten: COMMANDS.length,
                    chats: chats.join(', ') || null,
                })),
                flags.format,
            );
        },
        run: async ({ person, scope }) => {
            const { result } = await telegramSetup(scope).run({
                input: { channel: Channel.System, person, work },
            });
            const text = toText({ ...setupScreen(result.bots), back: [] });
            if (
                result.bots.length === 0 ||
                result.bots.some(({ fault }) => fault !== null)
            ) {
                throw new Error(text);
            }
            ui.lines(text.split('\n'), flags.format);
        },
    });
}
