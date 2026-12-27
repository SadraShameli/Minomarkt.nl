import { AlertKind } from '@minomarkt/shared/values/message-kinds';

import {
    paymentCheckText,
    type PaymentCheckValues,
} from '../lib/alert-texts.ts';
import { defineAlert, toOrder } from './alert.ts';
import { Sign } from './texts.ts';

function tell(values: PaymentCheckValues) {
    return { ...paymentCheckText(values), links: [toOrder(values.number)] };
}

export const paidOnlineAfterAll = defineAlert(AlertKind.PaidOnlineAfterAll, {
    label: 'Contante bestelling online betaald',
    tell,
});

export const paymentSentBack = defineAlert(AlertKind.PaymentSentBack, {
    label: 'Betaling vanzelf teruggestuurd',
    tell: (values) => ({ ...tell(values), sign: Sign.Money }),
});

export const paymentCheck = defineAlert(AlertKind.PaymentCheck, {
    label: 'Betaling controleren',
    tell,
});
