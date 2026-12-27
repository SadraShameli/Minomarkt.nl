import { AlertKind } from '@minomarkt/shared/values/message-kinds';

import { settingsOfService, setupText } from '../lib/alert-texts.ts';
import { defineAlert, toSettings } from './alert.ts';
import { ButtonText } from './texts.ts';

export const keysUnreadable = defineAlert(AlertKind.KeysUnreadable, {
    label: 'Koppeling werkt niet',
    tell: (values) => ({
        ...setupText(values),
        links: [
            toSettings(
                settingsOfService(values.service),
                ButtonText.OpenDashboard,
            ),
        ],
    }),
});
