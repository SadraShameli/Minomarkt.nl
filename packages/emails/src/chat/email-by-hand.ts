import { AlertKind } from '@minomarkt/shared/values/message-kinds';

import { defineAlert, toCustomer } from './alert.ts';

export const emailByHand = defineAlert(AlertKind.EmailByHand, {
    isPersonal: true,
    label: 'E-mailadres met de hand terugzetten',
    tell: ({ customerId, name, oldEmail }) => ({
        links: [toCustomer(customerId)],
        paragraphs: [
            `${name || 'Een klant'} klikte op ‘Dit was ik niet’, maar het oude e-mailadres kon niet worden teruggezet. Waarschijnlijk staat er al een ander account op.`,
            `Zet ${oldEmail} zelf terug bij de klant.`,
        ],
        title: 'E-mailadres met de hand terugzetten',
    }),
});
