import {
    defineMessage,
    MessageGroup,
    type ShopDetails,
} from '@minomarkt/emails/define';
import {
    Action,
    Dish,
    Paragraph,
    SmallPrint,
    TextLink,
} from '@minomarkt/emails/layout/blocks';
import { Mail } from '@minomarkt/emails/layout/layout';
import { LinkAddress, onSite } from '@minomarkt/emails/lib/addresses';
import { withShopName } from '@minomarkt/emails/lib/subject';
import { always, untilExpired } from '@minomarkt/emails/lib/useful';
import { LinkValues, MailDish } from '@minomarkt/emails/lib/values';
import { LINK_MINUTES, validityText } from '@minomarkt/shared/link-validity';
import {
    MessageChannel,
    MessageKind,
} from '@minomarkt/shared/values/message-kinds';
import { LinkKind } from '@minomarkt/shared/values/people';
import * as z from 'zod';

const StopValues = z.object({
    dish: MailDish,
    stopAddress: LinkAddress,
});

interface StopStockAlertProps {
    shop: ShopDetails;
    stopAddress: LinkAddress;
}

function StopStockAlert({ shop, stopAddress }: StopStockAlertProps) {
    return (
        <SmallPrint>
            Je krijgt deze e-mail omdat je met dit e-mailadres een
            voorraadmelding hebt aangevraagd. Wil je dit niet?{' '}
            <TextLink href={onSite(stopAddress, shop)}>Meld je af</TextLink>
        </SmallPrint>
    );
}

export const stockAlertConfirm = defineMessage({
    kind: MessageKind.StockAlertConfirm,
    channel: MessageChannel.Email,
    group: MessageGroup.Account,
    label: 'Voorraadmelding bevestigen',
    startsOn: false,
    values: LinkValues.extend({ dish: MailDish }),
    subject: ({ dish }, shop) =>
        withShopName(`Bevestig je voorraadmelding: ${dish.name}`, shop),
    body: ({ address, dish }, shop) => (
        <Mail
            preview="Wil je een bericht als dit gerecht er weer is? Bevestig dan je e-mailadres."
            shop={shop}
            title="Bevestig je voorraadmelding"
        >
            <Paragraph>
                Wil je een bericht als dit gerecht er weer is? Bevestig dan je
                e-mailadres.
            </Paragraph>
            <Dish dish={dish} shop={shop} />
            <Action href={onSite(address, shop)}>Bevestigen</Action>
            <SmallPrint>
                Deze link werkt nog{' '}
                {validityText(LINK_MINUTES[LinkKind.StockAlert])}.
            </SmallPrint>
            <SmallPrint>
                Je krijgt deze e-mail omdat iemand met dit e-mailadres een
                voorraadmelding heeft aangevraagd. Was jij dit niet? Neem
                contact met ons op als je deze e-mails blijft krijgen.
            </SmallPrint>
        </Mail>
    ),
    isStillUseful: untilExpired,
});

export const stockAlertConfirmed = defineMessage({
    kind: MessageKind.StockAlertConfirmed,
    channel: MessageChannel.Email,
    group: MessageGroup.Account,
    label: 'Voorraadmelding bevestigd',
    startsOn: false,
    values: StopValues,
    subject: ({ dish }, shop) =>
        withShopName(`Je voorraadmelding staat aan: ${dish.name}`, shop),
    body: ({ dish, stopAddress }, shop) => (
        <Mail
            preview="We sturen je een bericht zodra dit gerecht weer te bestellen is."
            shop={shop}
            title="Je voorraadmelding staat aan"
        >
            <Paragraph>
                We sturen je een bericht zodra dit gerecht weer te bestellen is.
            </Paragraph>
            <Dish dish={dish} shop={shop} />
            <StopStockAlert shop={shop} stopAddress={stopAddress} />
        </Mail>
    ),
    isStillUseful: always,
});

export const stockAlertBack = defineMessage({
    kind: MessageKind.StockAlertBack,
    channel: MessageChannel.Email,
    group: MessageGroup.Account,
    label: 'Weer op voorraad',
    startsOn: false,
    values: StopValues.extend({ dishAddress: LinkAddress }),
    subject: ({ dish }, shop) =>
        withShopName(`Weer te bestellen: ${dish.name}`, shop),
    body: ({ dish, dishAddress, stopAddress }, shop) => (
        <Mail
            preview="Goed nieuws: dit gerecht is weer te bestellen."
            shop={shop}
            title="Weer te bestellen"
        >
            <Paragraph>
                Goed nieuws: dit gerecht is weer te bestellen.
            </Paragraph>
            <Dish dish={dish} shop={shop} />
            <Action href={onSite(dishAddress, shop)}>Gerecht bekijken</Action>
            <StopStockAlert shop={shop} stopAddress={stopAddress} />
        </Mail>
    ),
    isStillUseful: always,
});
