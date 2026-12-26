import { AlertKind } from '@minomarkt/shared/values/message-kinds';
import { OrderState } from '@minomarkt/shared/values/order';

import { amountText, momentText } from '../lib/dutch.ts';
import { whileOrderIs } from '../lib/useful.ts';
import { defineAlert, toOrder } from './alert.ts';

export const orderFailed = defineAlert(AlertKind.OrderFailed, {
    isSilent: true,
    isStillUseful: whileOrderIs(OrderState.WaitingForPayment),
    label: 'Betaling mislukt',
