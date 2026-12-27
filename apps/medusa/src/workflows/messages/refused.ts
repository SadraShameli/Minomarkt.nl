import type { MedusaContainer } from '@medusajs/framework/types';
import { MessageKind } from '@minomarkt/shared/values/message-kinds';
import { RefusalKind } from '@minomarkt/shared/values/people';

import { findAlert } from '~/workflows/stock-alerts/open-alert';

import { hasRefusal } from './has-refusal';
import type { MessageRow } from './message-row';
import { subjectOf } from './person-message';

export async function isRefused(
    scope: MedusaContainer,
    { kind, person, subject }: MessageRow,
): Promise<boolean> {
    switch (kind) {
        case MessageKind.OrderReminder: {
            return hasRefusal(scope, person, RefusalKind.Reminder);
        }
        case MessageKind.ReviewRequest: {
            return hasRefusal(scope, person, RefusalKind.Review);
        }
        case MessageKind.StockAlertBack:
        case MessageKind.StockAlertConfirmed: {
            const alert = await findAlert(scope, subjectOf(subject).id);
            return alert !== null && alert.stopped_at !== null;
        }
        default: {
            return false;
        }
    }
}
