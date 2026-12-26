import { LINK_MINUTES, validityText } from '@minomarkt/shared/link-validity';
import {
    MessageChannel,
    MessageKind,
} from '@minomarkt/shared/values/message-kinds';
import { LinkKind } from '@minomarkt/shared/values/people';

import { defineMessage, MessageGroup } from '../../define.ts';
import { LinkMail, NOT_ASKED } from '../../layout/link-mail.tsx';
import { onSite } from '../../lib/addresses.ts';
import { withShopName } from '../../lib/subject.ts';
import { untilExpired } from '../../lib/useful.ts';
import { LinkValues } from '../../lib/values.ts';

export const emailChangeConfirm = defineMessage({
    kind: MessageKind.EmailChangeConfirm,
    channel: MessageChannel.Email,
    group: MessageGroup.Account,
    label: 'Nieuw e-mailadres bevestigen',
    startsOn: true,
    values: LinkValues,
    subject: (_, shop) => withShopName('Bevestig je nieuwe e-mailadres', shop),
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
