import {
    AlertKind,
    MessageKind,
} from '@minomarkt/shared/values/message-kinds';

import { defineAlertMail } from '@minomarkt/emails/layout/alert-mail';
import { onSite } from '@minomarkt/emails/lib/addresses';
import { ALERT_VALUES } from '@minomarkt/emails/lib/alerts';
import { momentText } from '@minomarkt/emails/lib/dutch';
import { untilExpired } from '@minomarkt/emails/lib/useful';

export const shopMailboxConfirm = defineAlertMail({
    kind: MessageKind.ShopMailboxConfirm,
    label: 'Nieuw beheeradres bevestigen',
    startsOn: true,
    values: ALERT_VALUES[AlertKind.MailboxConfirm],
    content: ({ address, expiresAt }, shop) => ({
        button: { href: onSite(address, shop), text: 'Bevestigen' },
        paragraphs: [
            `Dit adres is ingevuld voor meldingen van ${shop.name}. Bevestig het, dan komen de meldingen voortaan hier binnen.`,
        ],
        smallPrint: `Deze link werkt tot ${momentText(expiresAt)}. Heb je dit niet aangevraagd? Dan hoef je niets te doen.`,
        title: 'Bevestig het nieuwe adres voor meldingen',
    }),
    isStillUseful: untilExpired,
});
