import { StaffAction } from '@minomarkt/shared/values/staff-actions';
import { defineCommand } from 'citty';

import { SET_UP_ARGS, setUp } from '~/cli/commands/telegram/set-up';
import { SetupWork } from '~/telegram/setup';

export const command = defineCommand({
    args: SET_UP_ARGS,
    meta: {
        description: 'Renew the address, commands and topics of every bot',
        name: 'connect',
    },
    run: ({ args }) =>
        setUp(args, StaffAction.TelegramConnect, SetupWork.Connection),
});
