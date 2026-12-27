import { Section } from 'react-email';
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
    TextLink,
} from './blocks.tsx';
import { Mail } from './layout.tsx';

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

function Opening({ line }: { line: OpeningLine }) {
    const { href, isStrong, label, value } = line;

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
    shop,
}: {
    content: AlertContent;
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
            return subject ?? withShopName(title, shop);
        },
        body: (values, shop) => (
            <AlertMail content={content(values, shop)} shop={shop} />
        ),
    });
}
