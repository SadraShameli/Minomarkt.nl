import { defineMessage, MessageGroup } from '@minomarkt/emails/define';
import { Paragraph } from '@minomarkt/emails/layout/blocks';
import { Mail } from '@minomarkt/emails/layout/layout';
import { defineLinkMail, NOT_ASKED } from '@minomarkt/emails/layout/link-mail';
import { onSite } from '@minomarkt/emails/lib/addresses';
import { withShopName } from '@minomarkt/emails/lib/subject';
import { always, untilExpired } from '@minomarkt/emails/lib/useful';
import { LinkValues } from '@minomarkt/emails/lib/values';
import {
    PRIVACY_FILE_MINUTES,
    validityText,
} from '@minomarkt/shared/link-validity';
import {
    MessageChannel,
    MessageKind,
} from '@minomarkt/shared/values/message-kinds';
import * as z from 'zod';

export const privacyConfirmCopy = defineLinkMail({
    kind: MessageKind.PrivacyConfirmCopy,
    label: 'Gegevens opvragen bevestigen',
    values: LinkValues,
    subject: (_, shop) => withShopName('Bevestig je verzoek', shop),
    content: ({ address }, shop) => ({
        button: 'Verzoek bevestigen',
        href: onSite(address, shop),
        smallPrint: NOT_ASKED,
        text: 'Je vroeg om een kopie van je gegevens. Bevestig dat jij dit bent.',
        title: 'Bevestig dat jij dit bent',
    }),
    isStillUseful: untilExpired,
});

export const privacyConfirmErase = defineLinkMail({
    kind: MessageKind.PrivacyConfirmErase,
    label: 'Gegevens wissen bevestigen',
    values: LinkValues,
    subject: (_, shop) => withShopName('Bevestig je verzoek', shop),
    content: ({ address }, shop) => ({
        button: 'Verzoek bevestigen',
        children: (
            <Paragraph>
                Bedragen en gerechten van je bestellingen moeten we 7 jaar
                bewaren voor de belasting. Je naam en contactgegevens halen we
                daar wel uit.
            </Paragraph>
        ),
        href: onSite(address, shop),
        smallPrint: NOT_ASKED,
        text: 'Je vroeg om je gegevens te wissen. Bevestig dat jij dit bent.',
        title: 'Bevestig dat jij dit bent',
    }),
    isStillUseful: untilExpired,
});

export const privacyCopyReady = defineLinkMail({
    kind: MessageKind.PrivacyCopyReady,
    label: 'Gegevens klaar',
    values: LinkValues,
    subject: (_, shop) => withShopName('Je gegevens staan klaar', shop),
    content: ({ address }, shop) => ({
        button: 'Gegevens downloaden',
        href: onSite(address, shop),
        smallPrint: 'Heb je dit niet aangevraagd? Neem dan contact met ons op.',
        text: `De kopie van je gegevens staat klaar. Je kunt het bestand ${validityText(PRIVACY_FILE_MINUTES)} lang downloaden.`,
        title: 'Je gegevens staan klaar',
    }),
    isStillUseful: untilExpired,
});

export const privacyErased = defineMessage({
    kind: MessageKind.PrivacyErased,
    channel: MessageChannel.Email,
    group: MessageGroup.Account,
    label: 'Gegevens gewist',
    values: z.object({}),
    subject: (_, shop) => withShopName('Je gegevens zijn gewist', shop),
    body: (_, shop) => (
        <Mail
            preview="Je gegevens zijn gewist."
            shop={shop}
            title="Je gegevens zijn gewist"
        >
            <Paragraph>Je gegevens zijn gewist.</Paragraph>
            <Paragraph>
                We bewaren alleen de bedragen en gerechten van je bestellingen,
                omdat de Belastingdienst dat vraagt. Je naam en contactgegevens
                staan daar niet meer bij.
            </Paragraph>
        </Mail>
    ),
    isStillUseful: always,
});
