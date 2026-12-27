import {
    PRIVACY_FILE_MINUTES,
    validityText,
} from '@minomarkt/shared/link-validity';
import {
    MessageChannel,
    MessageKind,
} from '@minomarkt/shared/values/message-kinds';

import { defineMessage, MessageGroup } from '@minomarkt/emails/define';
import { LinkMail } from '@minomarkt/emails/layout/link-mail';
import { onSite } from '@minomarkt/emails/lib/addresses';
import { withShopName } from '@minomarkt/emails/lib/subject';
import { untilExpired } from '@minomarkt/emails/lib/useful';
import { LinkValues } from '@minomarkt/emails/lib/values';

export const privacyCopyReady = defineMessage({
    kind: MessageKind.PrivacyCopyReady,
    channel: MessageChannel.Email,
    group: MessageGroup.Account,
    label: 'Gegevens klaar',
    startsOn: true,
    values: LinkValues,
    subject: (_, shop) => withShopName('Je gegevens staan klaar', shop),
    body: ({ address }, shop) => (
        <LinkMail
            button="Gegevens downloaden"
            href={onSite(address, shop)}
            shop={shop}
            smallPrint="Heb je dit niet aangevraagd? Neem dan contact met ons op."
            text={`De kopie van je gegevens staat klaar. Je kunt het bestand ${validityText(PRIVACY_FILE_MINUTES)} lang downloaden.`}
            title="Je gegevens staan klaar"
        />
    ),
    isStillUseful: untilExpired,
});
