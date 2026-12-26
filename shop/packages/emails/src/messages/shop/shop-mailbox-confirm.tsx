import {
    AlertKind,
    MessageKind,
} from '@minomarkt/shared/values/message-kinds';

import { defineAlertMail } from '../../layout/alert-mail.tsx';
import { onSite } from '../../lib/addresses.ts';
import { ALERT_VALUES } from '../../lib/alerts.ts';
import { momentText } from '../../lib/dutch.ts';
import { untilExpired } from '../../lib/useful.ts';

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
