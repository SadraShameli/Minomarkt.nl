import {
    AlertKind,
    MessageKind,
} from '@minomarkt/shared/values/message-kinds';
import { ActorKind } from '@minomarkt/shared/values/people';

import { defineAlertMail } from '@minomarkt/emails/layout/alert-mail';
import { DashboardPage, inDashboard } from '@minomarkt/emails/lib/addresses';
import { ALERT_VALUES } from '@minomarkt/emails/lib/alerts';
import { momentText } from '@minomarkt/emails/lib/dutch';
import { always } from '@minomarkt/emails/lib/useful';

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
