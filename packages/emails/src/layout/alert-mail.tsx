import type { Id } from '@minomarkt/shared/shapes/basics';
import { MessageChannel } from '@minomarkt/shared/values/message-kinds';
import { Section } from 'react-email';
import type * as z from 'zod';

import {
    defineMessage,
    type FramedMail,
    type MailMessage,
    MessageGroup,
    type ShopDetails,
} from '../define.ts';
import { DashboardPage, inDashboard } from '../lib/addresses.ts';
import type { AlertText } from '../lib/alert-texts.ts';
import { fromPerson } from '../lib/dutch.ts';
import { withShopName } from '../lib/subject.ts';
import type { MailDish, ShopOrder } from '../lib/values.ts';
import {
    Action,
    ContactDetails,
    Dish,
    type Fact,
    Facts,
    Paragraph,
    Quote,
    SmallPrint,
    TextLink,
} from './blocks.tsx';
import { Mail } from './layout.tsx';
import { Order } from './order.tsx';

export interface OpeningLine extends Fact {
    isStrong?: boolean;
}

export interface AlertContent extends AlertText {
    button?: { href: string; text: string };
    dish?: MailDish;
    facts?: readonly Fact[];
    hasColons?: boolean;
    opening?: readonly OpeningLine[];
    quote?: string;
    smallPrint?: string;
    subject?: string;
}

function Opening({ line }: { line: OpeningLine }) {
    const { href, isStrong, label } = line;
    const value = fromPerson(line.value);

    return (
        <Paragraph>
            {label}:{' '}
            {href ? (
                <TextLink href={href}>{value}</TextLink>
            ) : isStrong ? (
                <strong>{value}</strong>
            ) : (
                value
            )}
        </Paragraph>
    );
}

function AlertMail({
    content,
    order,
    shop,
}: {
    content: AlertContent;
    order?: ShopOrder | undefined;
    shop: ShopDetails;
}) {
    const {
        button,
        dish,
        facts,
        hasColons,
        opening = [],
        paragraphs,
        quote,
        smallPrint,
        title,
    } = content;

    return (
        <Mail preview={paragraphs[0] ?? title} shop={shop} title={title}>
            {paragraphs.map((paragraph) => (
                <Paragraph key={paragraph}>{paragraph}</Paragraph>
            ))}
            {opening.map((line) => (
                <Opening key={line.label} line={line} />
            ))}
            {dish && <Dish dish={dish} shop={shop} />}
            {quote && (
                <Section className="pb-[18px]">
                    <Quote>{quote}</Quote>
                </Section>
            )}
            {facts && <Facts hasColons={hasColons} rows={facts} />}
            {order && (
                <>
                    <Order order={order} shop={shop} />
                    <ContactDetails contact={order.contact} />
                </>
            )}
            {button && <Action href={button.href}>{button.text}</Action>}
            {smallPrint && <SmallPrint>{smallPrint}</SmallPrint>}
        </Mail>
    );
}

export function toOrder(
    id: Id,
    shop: ShopDetails,
    text = 'Bestelling bekijken',
) {
    return { href: inDashboard(DashboardPage.Orders, shop, id), text };
}

export function toCustomer(id: Id, shop: ShopDetails, text = 'Klant bekijken') {
    return { href: inDashboard(DashboardPage.Customers, shop, id), text };
}

export function defineAlertMail<Schema extends z.ZodType>({
    content,
    ...about
}: FramedMail<Schema, AlertContent>): MailMessage {
    return defineMessage({
        ...about,
        channel: MessageChannel.Email,
        group: MessageGroup.Shop,
        subject: (values, shop, locale) => {
            const { subject, title } = content(values, shop, locale);
            return subject ?? withShopName(title, shop);
        },
        body: (values, shop, locale, order) => (
            <AlertMail
                content={content(values, shop, locale)}
                order={order}
                shop={shop}
            />
        ),
    });
}
