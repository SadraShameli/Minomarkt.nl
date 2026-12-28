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
import { LinkAddress, pageOnSite } from '@minomarkt/emails/lib/addresses';
import { periodText } from '@minomarkt/emails/lib/period';
import { withShopName } from '@minomarkt/emails/lib/subject';
import { textIn } from '@minomarkt/emails/lib/text-in';
import { always, untilExpired } from '@minomarkt/emails/lib/useful';
import { LinkValues, MailDish } from '@minomarkt/emails/lib/values';
import { LINK_MINUTES } from '@minomarkt/shared/link-validity';
import type { Locale } from '@minomarkt/shared/values/locale';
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
    locale: Locale;
    shop: ShopDetails;
    stopAddress: LinkAddress;
}

function StopStockAlert({ locale, shop, stopAddress }: StopStockAlertProps) {
    return (
        <SmallPrint>
            {textIn(locale, 'stock').rich('stop', {
                link: (words) => (
                    <TextLink href={pageOnSite(stopAddress, shop, locale)}>
                        {words}
                    </TextLink>
                ),
            })}
        </SmallPrint>
    );
}

export const stockAlertConfirm = defineMessage({
    kind: MessageKind.StockAlertConfirm,
    channel: MessageChannel.Email,
    group: MessageGroup.Account,
    label: 'Voorraadmelding bevestigen',
    values: LinkValues.extend({ dish: MailDish }),
    subject: ({ dish }, shop, locale) =>
        withShopName(
            textIn(locale, 'stock')('confirm.subject', { dish: dish.name }),
            shop,
        ),
    body: ({ address, dish }, shop, locale) => {
        const t = textIn(locale, 'stock');
        return (
            <Mail
                locale={locale}
                preview={t('confirm.text')}
                shop={shop}
                title={t('confirm.title')}
            >
                <Paragraph>{t('confirm.text')}</Paragraph>
                <Dish dish={dish} locale={locale} shop={shop} />
                <Action href={pageOnSite(address, shop, locale)}>
                    {t('confirm.button')}
                </Action>
                <SmallPrint>
                    {t('confirm.expiry', {
                        period: periodText(
                            LINK_MINUTES[LinkKind.StockAlert],
                            locale,
                        ),
                    })}
                </SmallPrint>
                <SmallPrint>{t('confirm.why')}</SmallPrint>
            </Mail>
        );
    },
    isStillUseful: untilExpired,
});

export const stockAlertConfirmed = defineMessage({
    kind: MessageKind.StockAlertConfirmed,
    channel: MessageChannel.Email,
    group: MessageGroup.Account,
    label: 'Voorraadmelding bevestigd',
    values: StopValues,
    subject: ({ dish }, shop, locale) =>
        withShopName(
            textIn(locale, 'stock')('confirmed.subject', { dish: dish.name }),
            shop,
        ),
    body: ({ dish, stopAddress }, shop, locale) => {
        const t = textIn(locale, 'stock');
        return (
            <Mail
                locale={locale}
                preview={t('confirmed.text')}
                shop={shop}
                title={t('confirmed.title')}
            >
                <Paragraph>{t('confirmed.text')}</Paragraph>
                <Dish dish={dish} locale={locale} shop={shop} />
                <StopStockAlert
                    locale={locale}
                    shop={shop}
                    stopAddress={stopAddress}
                />
            </Mail>
        );
    },
    isStillUseful: always,
});

export const stockAlertBack = defineMessage({
    kind: MessageKind.StockAlertBack,
    channel: MessageChannel.Email,
    group: MessageGroup.Account,
    label: 'Weer op voorraad',
    values: StopValues.extend({ dishAddress: LinkAddress }),
    subject: ({ dish }, shop, locale) =>
        withShopName(
            textIn(locale, 'stock')('back.subject', { dish: dish.name }),
            shop,
        ),
    body: ({ dish, dishAddress, stopAddress }, shop, locale) => {
        const t = textIn(locale, 'stock');
        return (
            <Mail
                locale={locale}
                preview={t('back.text')}
                shop={shop}
                title={t('back.title')}
            >
                <Paragraph>{t('back.text')}</Paragraph>
                <Dish dish={dish} locale={locale} shop={shop} />
                <Action href={pageOnSite(dishAddress, shop, locale)}>
                    {t('back.button')}
                </Action>
                <StopStockAlert
                    locale={locale}
                    shop={shop}
                    stopAddress={stopAddress}
                />
            </Mail>
        );
    },
    isStillUseful: always,
});
