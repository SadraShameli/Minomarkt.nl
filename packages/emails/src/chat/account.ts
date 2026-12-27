import { AlertKind } from '@minomarkt/shared/values/message-kinds';

import { momentText } from '../lib/dutch.ts';
import { defineAlert, toCustomer } from './alert.ts';
import { Sign } from './texts.ts';

export const accountNew = defineAlert(AlertKind.AccountNew, {
    isPersonal: true,
    isSilent: true,
    label: 'Nieuw account',
    tell: ({ customerId, name, registeredAt }) => ({
        links: [toCustomer(customerId)],
        paragraphs: [
            `${name || 'Een klant'} heeft een account gemaakt.`,
            momentText(registeredAt),
        ],
        sign: Sign.Customer,
        title: 'Nieuw account',
    }),
});
