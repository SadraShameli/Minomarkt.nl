import { LINK_MINUTES, validityText } from '@minomarkt/shared/link-validity';
import {
    MessageChannel,
    MessageKind,
} from '@minomarkt/shared/values/message-kinds';
import { LinkKind } from '@minomarkt/shared/values/people';

import { defineMessage, MessageGroup } from '@minomarkt/emails/define';
import { LinkMail, NOT_ASKED } from '@minomarkt/emails/layout/link-mail';
import { onSite } from '@minomarkt/emails/lib/addresses';
import { untilExpired } from '@minomarkt/emails/lib/useful';
import { LinkValues } from '@minomarkt/emails/lib/values';

export const emailChangeConfirm = defineMessage({
    kind: MessageKind.EmailChangeConfirm,
    channel: MessageChannel.Email,
    group: MessageGroup.Account,
    label: 'Nieuw e-mailadres bevestigen',
    startsOn: true,
    values: LinkValues,
    subject: () => 'Bevestig je nieuwe e-mailadres',
    body: ({ address }, shop) => (
        <LinkMail
            button="E-mailadres bevestigen"
            href={onSite(address, shop)}
            shop={shop}
            smallPrint={`Deze link verloopt over ${validityText(LINK_MINUTES[LinkKind.EmailChange])} en werkt eenmalig. ${NOT_ASKED}`}
            text={`Klik op de knop hieronder om dit e-mailadres te gebruiken voor je account bij ${shop.name}. Tot die tijd blijft je oude adres gelden.`}
            title="Bevestig je nieuwe e-mailadres"
        />
    ),
    isStillUseful: untilExpired,
});
