import {
    defineMessage,
    MessageGroup,
    type ShopDetails,
} from '@minomarkt/emails/define';
import { Greeting, Paragraph, TextLink } from '@minomarkt/emails/layout/blocks';
import { Mail } from '@minomarkt/emails/layout/layout';
import { defineLinkMail } from '@minomarkt/emails/layout/link-mail';
import { ACCOUNT_PAGE, pageOnSite } from '@minomarkt/emails/lib/addresses';
import { periodText } from '@minomarkt/emails/lib/period';
import { withShopName } from '@minomarkt/emails/lib/subject';
import { textIn } from '@minomarkt/emails/lib/text-in';
import { always, untilExpired } from '@minomarkt/emails/lib/useful';
import {
    LinkValues,
    PersonalLinkValues,
    PersonValues,
} from '@minomarkt/emails/lib/values';
import { keptTogether } from '@minomarkt/shared/amounts';
import { LINK_MINUTES } from '@minomarkt/shared/link-validity';
import { LONGEST_EMAIL } from '@minomarkt/shared/values/lengths';
import type { Locale } from '@minomarkt/shared/values/locale';
import {
    MessageChannel,
    MessageKind,
} from '@minomarkt/shared/values/message-kinds';
import { LinkKind } from '@minomarkt/shared/values/people';
import * as z from 'zod';

function notAskedIn(locale: Locale): string {
    return textIn(locale, 'frame')('notAsked');
}

function passwordLinkExpiry(locale: Locale): string {
    return textIn(locale, 'account')('linkExpiry', {
        period: periodText(LINK_MINUTES[LinkKind.SetPassword], locale),
    });
}

function AccountLink({ locale, shop }: { locale: Locale; shop: ShopDetails }) {
    return (
        <Paragraph>
            <TextLink href={pageOnSite(ACCOUNT_PAGE, shop, locale)}>
                {textIn(locale, 'account')('created.link')}
            </TextLink>
        </Paragraph>
    );
}

export const accountCreated = defineMessage({
    kind: MessageKind.AccountCreated,
    channel: MessageChannel.Email,
    group: MessageGroup.Account,
    label: 'Nieuw account, eigen wachtwoord',
    values: PersonValues,
    subject: (_, shop, locale) =>
        textIn(locale, 'account')('created.subject', { shop: shop.name }),
    body: ({ firstName }, shop, locale) => {
        const t = textIn(locale, 'account');
        const text = t('created.text', { shop: shop.name });
        return (
            <Mail
                locale={locale}
                preview={text}
                shop={shop}
                title={t('created.title', { shop: shop.name })}
            >
                <Greeting locale={locale} name={firstName} />
                <Paragraph>{text}</Paragraph>
                <AccountLink locale={locale} shop={shop} />
            </Mail>
        );
    },
    isStillUseful: always,
});

export const accountCreatedSetPassword = defineLinkMail({
    kind: MessageKind.AccountCreatedSetPassword,
    label: 'Nieuw account, wachtwoord instellen',
    values: PersonalLinkValues,
    subject: (_, shop, locale) =>
        textIn(locale, 'account')('created.subject', { shop: shop.name }),
    content: ({ address, firstName }, shop, locale) => {
        const t = textIn(locale, 'account');
        return {
            button: t('created.button'),
            closing: <AccountLink locale={locale} shop={shop} />,
            firstName,
            href: pageOnSite(address, shop, locale),
            smallPrint: passwordLinkExpiry(locale),
            text: t('created.text', { shop: shop.name }),
            title: t('created.title', { shop: shop.name }),
        };
    },
    isStillUseful: untilExpired,
});

export const emailConfirm = defineLinkMail({
    kind: MessageKind.EmailConfirm,
    label: 'E-mailadres bevestigen',
    values: PersonalLinkValues.extend({
        email: z.email().max(LONGEST_EMAIL),
    }),
    subject: (_, shop, locale) =>
        textIn(locale, 'account')('confirm.subject', { shop: shop.name }),
    content: ({ address, email, firstName }, shop, locale) => {
        const t = textIn(locale, 'account');
        return {
            button: t('confirm.button'),
            closing: (
                <Paragraph>
                    {`${notAskedIn(locale)} ${t('confirm.ignore')}`}
                </Paragraph>
            ),
            firstName,
            href: pageOnSite(address, shop, locale),
            text: t('confirm.text', { email: keptTogether(email, locale) }),
            title: t('confirm.title'),
        };
    },
    isStillUseful: untilExpired,
});

export const emailChangeConfirm = defineLinkMail({
    kind: MessageKind.EmailChangeConfirm,
    label: 'Nieuw e-mailadres bevestigen',
    values: LinkValues,
    subject: (_values, _shop, locale) =>
        textIn(locale, 'account')('changeConfirm.title'),
    content: ({ address }, shop, locale) => {
        const t = textIn(locale, 'account');
        const expiry = t('changeConfirm.expiry', {
            period: periodText(LINK_MINUTES[LinkKind.EmailChange], locale),
        });
        return {
            button: t('confirm.button'),
            href: pageOnSite(address, shop, locale),
            smallPrint: `${expiry} ${notAskedIn(locale)}`,
            text: t('changeConfirm.text', { shop: shop.name }),
            title: t('changeConfirm.title'),
        };
    },
    isStillUseful: untilExpired,
});

export const emailChangeNotice = defineLinkMail({
    kind: MessageKind.EmailChangeNotice,
    label: 'E-mailadres wijzigen: melding aan het oude adres',
    values: LinkValues.extend({
        newEmail: z.email().max(LONGEST_EMAIL),
    }),
    subject: (_values, _shop, locale) =>
        textIn(locale, 'account')('changeNotice.title'),
    content: ({ address, newEmail }, shop, locale) => {
        const t = textIn(locale, 'account');
        return {
            button: t('changeNotice.button'),
            href: pageOnSite(address, shop, locale),
            smallPrint: t('changeNotice.expiry', {
                period: periodText(LINK_MINUTES[LinkKind.EmailUndo], locale),
            }),
            text: t('changeNotice.text', {
                email: keptTogether(newEmail, locale),
                shop: shop.name,
            }),
            title: t('changeNotice.title'),
        };
    },
    isStillUseful: untilExpired,
});

export const emailChanged = defineMessage({
    kind: MessageKind.EmailChanged,
    channel: MessageChannel.Email,
    group: MessageGroup.Account,
    label: 'E-mailadres gewijzigd',
    values: PersonValues,
    subject: (_, shop, locale) =>
        withShopName(textIn(locale, 'account')('changed.title'), shop),
    body: ({ firstName }, shop, locale) => {
        const t = textIn(locale, 'account');
        return (
            <Mail
                locale={locale}
                preview={t('changed.text')}
                shop={shop}
                title={t('changed.title')}
            >
                <Greeting locale={locale} name={firstName} />
                <Paragraph>{t('changed.text')}</Paragraph>
                <Paragraph>
                    {t.rich('changed.help', {
                        email: () => (
                            <span dir="ltr">
                                <TextLink href={`mailto:${shop.email}`}>
                                    {shop.email}
                                </TextLink>
                            </span>
                        ),
                        phone: () => <span dir="ltr">{shop.phone}</span>,
                    })}
                </Paragraph>
            </Mail>
        );
    },
    isStillUseful: always,
});

export const passwordReset = defineLinkMail({
    kind: MessageKind.PasswordReset,
    label: 'Nieuw wachtwoord',
    values: PersonalLinkValues,
    subject: (_, shop, locale) =>
        textIn(locale, 'account')('passwordReset.subject', {
            shop: shop.name,
        }),
    content: ({ address, firstName }, shop, locale) => {
        const t = textIn(locale, 'account');
        return {
            button: t('passwordReset.button'),
            firstName,
            href: pageOnSite(address, shop, locale),
            smallPrint: `${passwordLinkExpiry(locale)} ${notAskedIn(locale)}`,
            text: t('passwordReset.text', { shop: shop.name }),
            title: t('passwordReset.title'),
        };
    },
    isStillUseful: untilExpired,
});

export const passwordChanged = defineMessage({
    kind: MessageKind.PasswordChanged,
    channel: MessageChannel.Email,
    group: MessageGroup.Account,
    label: 'Wachtwoord gewijzigd',
    values: PersonValues,
    subject: (_, shop, locale) =>
        withShopName(textIn(locale, 'account')('passwordChanged.title'), shop),
    body: ({ firstName }, shop, locale) => {
        const t = textIn(locale, 'account');
        const text = t('passwordChanged.text', { shop: shop.name });
        return (
            <Mail
                locale={locale}
                preview={text}
                shop={shop}
                title={t('passwordChanged.title')}
            >
                <Greeting locale={locale} name={firstName} />
                <Paragraph>{text}</Paragraph>
                <Paragraph>{t('passwordChanged.help')}</Paragraph>
            </Mail>
        );
    },
    isStillUseful: always,
});
