import type { ReactNode } from 'react';

import type { ShopDetails } from '../define.ts';
import { DashboardPage, inDashboard } from '../lib/addresses.ts';
import type { CustomerOrder, ShopOrder } from '../lib/values.ts';
import { Action, ContactDetails, Greeting, Paragraph } from './blocks.tsx';
import { Mail } from './layout.tsx';
import { Order } from './order.tsx';

interface CustomerOrderMailProps {
    children?: ReactNode;
    closing?: ReactNode;
    greets?: boolean;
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
    order,
    shop,
    showsContact = false,
    text,
    title,
}: CustomerOrderMailProps) {
    return (
        <Mail preview={text} shop={shop} title={title}>
            {greets && <Greeting name={order.contact.firstName} />}
            <Paragraph>{text}</Paragraph>
            {children}
            <Order order={order} shop={shop} />
            {showsContact && <ContactDetails contact={order.contact} />}
            {closing}
        </Mail>
    );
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
            <Action href={inDashboard(DashboardPage.Orders, shop, order.id)}>
                Bestelling bekijken
            </Action>
            <Order order={order} shop={shop} />
            <ContactDetails contact={order.contact} />
        </Mail>
    );
}
