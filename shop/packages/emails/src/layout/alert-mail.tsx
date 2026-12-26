import type * as z from 'zod';

import { MessageChannel } from '@minomarkt/shared/values/message-kinds';

import {
    defineMessage,
    type MailMessage,
    type MailOrSmsKind,
    MessageGroup,
    type PresentState,
    type ShopDetails,
} from '../define.ts';
import type { AlertText } from '../lib/alert-texts.ts';
import { withShopName } from '../lib/subject.ts';
import type { MailDish } from '../lib/values.ts';
import {
    Action,
    Dish,
    type Fact,
    Facts,
    Paragraph,
    Quote,
    SmallPrint,
} from './blocks.tsx';
import { Mail } from './layout.tsx';

export interface AlertContent extends AlertText {
    button?: { href: string; text: string };
    dish?: MailDish;
    facts?: readonly Fact[];
    quote?: string;
    smallPrint?: string;
    subject?: string;
}

interface AlertMailInput<Schema extends z.ZodType> {
    content: (values: z.output<Schema>, shop: ShopDetails) => AlertContent;
    isStillUseful: (
        values: z.output<Schema>,
        present: PresentState,
    ) => boolean;
    kind: MailOrSmsKind;
    label: string;
    startsOn: boolean;
    values: Schema;
}

function AlertMail({
    content,
    shop,
}: {
    content: AlertContent;
    shop: ShopDetails;
}) {
    const { button, dish, facts, paragraphs, quote, smallPrint, title } =
        content;

    return (
        <Mail preview={paragraphs[0] ?? title} shop={shop} title={title}>
            {paragraphs.map((paragraph) => (
                <Paragraph key={paragraph}>{paragraph}</Paragraph>
            ))}
            {dish && <Dish dish={dish} shop={shop} />}
            {quote && <Quote>{quote}</Quote>}
            {facts && <Facts rows={facts} />}
            {button && <Action href={button.href}>{button.text}</Action>}
            {smallPrint && <SmallPrint>{smallPrint}</SmallPrint>}
        </Mail>
    );
}

export function defineAlertMail<Schema extends z.ZodType>({
    content,
    ...about
}: AlertMailInput<Schema>): MailMessage {
    return defineMessage({
        ...about,
        channel: MessageChannel.Email,
        group: MessageGroup.Shop,
        subject: (values, shop) => {
            const { subject, title } = content(values, shop);
            return withShopName(subject ?? title, shop);
        },
        body: (values, shop) => (
            <AlertMail content={content(values, shop)} shop={shop} />
        ),
    });
}
