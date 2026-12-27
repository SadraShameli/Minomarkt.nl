import { defineCommand } from 'citty';

import {
    SWITCH_ARGS,
    switchItem,
} from '~/cli/commands/availability/switch-item';
import { AvailabilityState } from '~/workflows/catalogue/availability';

export const command = defineCommand({
    args: SWITCH_ARGS,
    meta: { description: 'Switch a dish or choice on again', name: 'on' },
    run: ({ args }) => switchItem(args, AvailabilityState.On),
});
