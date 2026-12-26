import {
    AlertKind,
    MessageKind,
} from '@minomarkt/shared/values/message-kinds';
import { ActorKind } from '@minomarkt/shared/values/people';

import { defineAlertMail } from '../../layout/alert-mail.tsx';
import { DashboardPage, inDashboard } from '../../lib/addresses.ts';
import { ALERT_VALUES } from '../../lib/alerts.ts';
import { momentText } from '../../lib/dutch.ts';
import { always } from '../../lib/useful.ts';

export const shopPasswordChanged = defineAlertMail({
    kind: MessageKind.ShopPasswordChanged,
    label: 'Wachtwoord gewijzigd',
    startsOn: true,
    values: ALERT_VALUES[AlertKind.PasswordChanged],
    content: ({ account, accountId, changedAt, email, name }, shop) => ({
        button:
            account === ActorKind.Customer
                ? {
                      href: inDashboard(
                          DashboardPage.Customers,
                          shop,
                          accountId,
                      ),
                      text: 'Klant bekijken',
                  }
                : {
                      href: inDashboard(DashboardPage.Staff, shop),
                      text: 'Medewerkers bekijken',
                  },
        facts: [
            ...(name === '' ? [] : [{ label: 'Naam', value: name }]),
            { label: 'E-mail', value: email },
            { label: 'Gewijzigd op', value: momentText(changedAt) },
        ],
        paragraphs: [
            `${name || email} heeft via een link een nieuw wachtwoord ingesteld.`,
        ],
        title:
            account === ActorKind.Customer
                ? 'Wachtwoord van een klant gewijzigd'
                : 'Wachtwoord van een medewerker gewijzigd',
    }),
    isStillUseful: always,
});
