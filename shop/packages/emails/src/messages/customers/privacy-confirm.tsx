import {
    MessageChannel,
    MessageKind,
} from '@minomarkt/shared/values/message-kinds';

import { defineMessage, MessageGroup } from '@minomarkt/emails/define';
import { Paragraph } from '@minomarkt/emails/layout/blocks';
import { LinkMail, NOT_ASKED } from '@minomarkt/emails/layout/link-mail';
import { onSite } from '@minomarkt/emails/lib/addresses';
import { withShopName } from '@minomarkt/emails/lib/subject';
import { untilExpired } from '@minomarkt/emails/lib/useful';
import { LinkValues } from '@minomarkt/emails/lib/values';

export const privacyConfirmCopy = defineMessage({
    kind: MessageKind.PrivacyConfirmCopy,
    channel: MessageChannel.Email,
    group: MessageGroup.Account,
    label: 'Gegevens opvragen bevestigen',
    startsOn: true,
    values: LinkValues,
    subject: (_, shop) => withShopName('Bevestig je verzoek', shop),
    body: ({ address }, shop) => (
        <LinkMail
            button="Verzoek bevestigen"
            href={onSite(address, shop)}
            shop={shop}
            smallPrint={NOT_ASKED}
            text="Je vroeg om een kopie van je gegevens. Bevestig dat jij dit bent."
            title="Bevestig dat jij dit bent"
        />
    ),
    isStillUseful: untilExpired,
});

export const privacyConfirmErase = defineMessage({
    kind: MessageKind.PrivacyConfirmErase,
    channel: MessageChannel.Email,
    group: MessageGroup.Account,
    label: 'Gegevens wissen bevestigen',
    startsOn: true,
    values: LinkValues,
    subject: (_, shop) => withShopName('Bevestig je verzoek', shop),
    body: ({ address }, shop) => (
        <LinkMail
            button="Verzoek bevestigen"
            href={onSite(address, shop)}
            shop={shop}
            smallPrint={NOT_ASKED}
            text="Je vroeg om je gegevens te wissen. Bevestig dat jij dit bent."
            title="Bevestig dat jij dit bent"
        >
            <Paragraph>
                Bedragen en gerechten van je bestellingen moeten we 7 jaar
                bewaren voor de belasting. Je naam en contactgegevens halen we
                daar wel uit.
            </Paragraph>
        </LinkMail>
    ),
    isStillUseful: untilExpired,
});
