import { AlertKind } from '@minomarkt/shared/values/message-kinds';

import { DashboardPage } from '../lib/addresses.ts';
import { messageFailedText } from '../lib/alert-texts.ts';
import { defineAlert, toPage } from './alert.ts';

export const messageFailed = defineAlert(AlertKind.MessageFailed, {
    label: 'Bericht blijft mislukken',
    tell: (values) => ({
        ...messageFailedText(values),
        links: [toPage(DashboardPage.Status)],
    }),
});
