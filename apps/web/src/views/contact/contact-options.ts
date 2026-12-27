import type { SiteSettings } from '@minomarkt/shared/shapes/site-settings';

import { DrawingName } from '~/components/drawings/names';
import { phoneInGroups } from '~/components/page/contact-details';
import type { Translator } from '~/lib/i18n/translator';

type Company = Pick<
    SiteSettings['company'],
    'address' | 'email' | 'phone' | 'socials'
>;

export interface ContactOption {
    readonly address: string;
    readonly drawing: DrawingName;
    readonly opensNewTab: boolean;
    readonly text: string;
    readonly title: string;
}

interface ContactWords {
    readonly common: Translator<'common'>;
    readonly t: Translator<'pages'>;
}

const PHONE = 'tel:';
const WHATSAPP = 'whatsapp';

export function contactOptions(
    { address: { street }, email, phone, socials }: Company,
    routeUrl: string,
    phoneText: string,
    { common, t }: ContactWords,
): ContactOption[] {
    const whatsapp = socials.find(({ icon }) => icon === WHATSAPP);
    const options: (ContactOption | false)[] = [
        phone !== '' && {
            address: `${PHONE}${phone}`,
            drawing: DrawingName.Receiver,
            opensNewTab: false,
            text: phoneInGroups(phone),
            title: phoneText || t('callUs'),
        },
        whatsapp !== undefined && {
            address: whatsapp.url,
            drawing: DrawingName.Chat,
            opensNewTab: true,
            text: t('contact.message'),
            title: 'WhatsApp',
        },
        email !== '' && {
            address: `mailto:${email}`,
            drawing: DrawingName.Envelope,
            opensNewTab: false,
            text: email,
            title: common('contact.email'),
        },
        street !== '' && {
            address: routeUrl,
            drawing: DrawingName.Route,
            opensNewTab: true,
            text: street,
            title: t('contact.route'),
        },
    ];

    return options.filter((option) => option !== false);
}
