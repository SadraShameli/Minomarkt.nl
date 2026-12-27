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
    shop,
    smallPrint,
    text,
    title,
}: LinkMailProps) {
    return (
        <Mail preview={text} shop={shop} title={title}>
            {firstName !== undefined && <Greeting name={firstName} />}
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
}: TitledMail<Schema, Omit<LinkMailProps, 'shop'>>): MailMessage {
    return defineMessage({
        ...about,
        channel: MessageChannel.Email,
        group: MessageGroup.Account,
        body: (values, shop) => (
            <LinkMail {...content(values, shop)} shop={shop} />
        ),
    });
}
