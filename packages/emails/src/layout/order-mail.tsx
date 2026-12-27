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
import type { CustomerOrder, ShopOrder } from '../lib/values.ts';
import { ContactDetails, Greeting, Paragraph } from './blocks.tsx';
import { Mail } from './layout.tsx';
import { Order } from './order.tsx';

interface CustomerOrderMailProps {
    children?: ReactNode;
    closing?: ReactNode;
    greets?: boolean;
    locale: Locale;
    order: CustomerOrder;
    shop: ShopDetails;
    showsContact?: boolean;
    text: string;
    title: string;
}

export function CustomerOrderMail({
    children,
    closing,
    greets = true,
    locale,
    order,
    shop,
    showsContact = true,
    text,
    title,
}: CustomerOrderMailProps) {
    return (
        <Mail locale={locale} preview={text} shop={shop} title={title}>
            {greets && (
                <Greeting locale={locale} name={order.contact.firstName} />
            )}
            <Paragraph>{text}</Paragraph>
            {children}
            <Order locale={locale} order={order} shop={shop} />
            {showsContact && (
                <ContactDetails contact={order.contact} locale={locale} />
            )}
            {closing}
        </Mail>
    );
}

export function defineOrderMail<Schema extends z.ZodType>({
    content,
    ...about
}: TitledMail<
    Schema,
    Omit<CustomerOrderMailProps, 'locale' | 'shop'>
>): MailMessage {
    return defineMessage({
        ...about,
        channel: MessageChannel.Email,
        group: MessageGroup.Orders,
        body: (values, shop, locale) => (
            <CustomerOrderMail
                {...content(values, shop, locale)}
                locale={locale}
                shop={shop}
            />
        ),
    });
}

interface ShopOrderMailProps {
    order: ShopOrder;
    shop: ShopDetails;
    text: string;
    title: string;
}

export function ShopOrderMail({
    order,
    shop,
    text,
    title,
}: ShopOrderMailProps) {
    return (
        <Mail preview={text} shop={shop} title={title}>
            <Paragraph>{text}</Paragraph>
            <Order order={order} shop={shop} />
            <ContactDetails contact={order.contact} />
        </Mail>
    );
}
