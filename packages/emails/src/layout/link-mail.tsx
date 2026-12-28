import type { Locale } from '@minomarkt/shared/values/locale';
import { MessageChannel } from '@minomarkt/shared/values/message-kinds';
import type { ReactNode } from 'react';
import type * as z from 'zod';

import {
    defineMessage,
    type MailMessage,
    MessageGroup,
    type ShopDetails,
    type TitledMail,
} from '../define.ts';
import { Action, Greeting, Paragraph, SmallPrint } from './blocks.tsx';
import { Mail } from './layout.tsx';

export const NOT_ASKED =
    'Heb je dit niet aangevraagd? Dan hoef je niets te doen.';

interface LinkMailProps {
    button: string;
    children?: ReactNode;
    closing?: ReactNode;
    firstName?: string;
    href: string;
    locale: Locale;
    shop: ShopDetails;
    smallPrint?: ReactNode;
    text: string;
    title: string;
}

function LinkMail({
    button,
    children,
    closing,
    firstName,
    href,
    locale,
    shop,
    smallPrint,
    text,
    title,
}: LinkMailProps) {
    return (
        <Mail locale={locale} preview={text} shop={shop} title={title}>
            {firstName !== undefined && (
                <Greeting locale={locale} name={firstName} />
            )}
            <Paragraph>{text}</Paragraph>
            {children}
            <Action href={href}>{button}</Action>
            {closing}
            {smallPrint && <SmallPrint>{smallPrint}</SmallPrint>}
        </Mail>
    );
}

export function defineLinkMail<Schema extends z.ZodType>({
    content,
    ...about
}: TitledMail<Schema, Omit<LinkMailProps, 'locale' | 'shop'>>): MailMessage {
    return defineMessage({
        ...about,
        channel: MessageChannel.Email,
        group: MessageGroup.Account,
        body: (values, shop, locale) => (
            <LinkMail
                {...content(values, shop, locale)}
                locale={locale}
                shop={shop}
            />
        ),
    });
}
