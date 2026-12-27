import {
    DEFAULT_LOCALE,
    Direction,
    directionOf,
    type Locale,
} from '@minomarkt/shared/values/locale';
import { Fragment, type ReactNode } from 'react';
import {
    Body,
    Container,
    Font,
    Head,
    Heading,
    Html,
    Img,
    Link,
    Preview,
    Section,
    Text,
} from 'react-email';

import type { ShopDetails } from '../define.ts';
import { MAIL_LETTERS, onSite } from '../lib/addresses.ts';
import { MailTailwind } from './tailwind.tsx';

const OUTLOOK_LETTERS =
    '<!--[if mso]><style>*{font-family:Arial,sans-serif !important}</style><![endif]-->';
const EMAIL_WORD = 'e-mailadres';
const FOOT =
    'm-0 mb-1 font-mail text-[16px] leading-[1.5] text-primary-900 dark:text-primary-50';

interface MailProps {
    children: ReactNode;
    locale?: Locale;
    preview: string;
    shop: ShopDetails;
    title: string;
}

function UnbrokenEmailWord({ text }: { text: string }) {
    const [first, ...others] = text.split(EMAIL_WORD);

    return (
        <>
            {first}
            {others.map((part, position) => (
                <Fragment key={position}>
                    <span className="whitespace-nowrap">{EMAIL_WORD}</span>
                    {part}
                </Fragment>
            ))}
        </>
    );
}

function Brand({ shop }: { shop: ShopDetails }) {
    return (
        <Link
            className="font-mail inline-block text-[24px] font-extrabold text-white no-underline"
            href={shop.siteUrl}
        >
            {shop.logoUrl ? (
                <Img
                    alt={shop.name}
                    className="block h-auto w-[150px] text-white"
                    src={shop.logoUrl}
                    width="150"
                />
            ) : (
                shop.name
            )}
        </Link>
    );
}

function Foot({ shop }: { shop: ShopDetails }) {
    const { address, email, kvk, name, phone } = shop;
    const where = [address.street, address.city].filter(Boolean).join(', ');

    return (
        <Section className="phone:px-[22px] phone:pb-10 phone:pt-[26px] px-10 pt-7 pb-5 text-center">
            <Text className="font-mail m-0 mb-1 text-[17px] leading-[1.5] font-bold text-primary-950 dark:text-primary-50">
                {name}
            </Text>
            {where && <Text className={FOOT}>{where}</Text>}
            {(phone || email) && (
                <Text className={FOOT}>
                    {phone && <span dir="ltr">{phone}</span>}
                    {phone && email && ' · '}
                    {email && (
                        <Link
                            className="text-primary-900 underline dark:text-primary-50"
                            href={`mailto:${email}`}
                        >
                            {email}
                        </Link>
                    )}
                </Text>
            )}
            {kvk && <Text className={FOOT}>KvK {kvk}</Text>}
        </Section>
    );
}

export function Mail({
    children,
    locale = DEFAULT_LOCALE,
    preview,
    shop,
    title,
}: MailProps) {
    const direction = directionOf(locale);
    const isRightToLeft = direction === Direction.RightToLeft;

    return (
        <Html dir={direction} lang={locale}>
            <MailTailwind>
                <Head>
                    <meta
                        content="width=device-width, initial-scale=1"
                        name="viewport"
                    />
                    <meta
                        content="telephone=no, date=no, address=no, email=no"
                        name="format-detection"
                    />
                    <meta content="light dark" name="color-scheme" />
                    <meta content="light dark" name="supported-color-schemes" />
                    <title>{title}</title>
                    <Font
                        fallbackFontFamily={[
                            'Arial',
                            'Helvetica',
                            'sans-serif',
                        ]}
                        fontFamily="Gabarito"
                        fontWeight="400 900"
                        webFont={{
                            format: 'woff2',
                            url: onSite(MAIL_LETTERS, shop),
                        }}
                    />
                </Head>
                <Body
                    className="font-mail m-0 bg-primary-100 p-0 dark:bg-primary-950"
                    dir={direction}
                    lang={locale}
                >
                    <div
                        dangerouslySetInnerHTML={{ __html: OUTLOOK_LETTERS }}
                    />
                    <Preview useTitleTag={false}>{preview}</Preview>
                    <Section className="phone:p-0 bg-primary-100 px-4 py-8 dark:bg-primary-950">
                        <Container className="max-w-[600px]">
                            <Section className="phone:rounded-none rounded-t-[36px] bg-white dark:bg-primary-950">
                                <Section className="phone:rounded-t-none phone:rounded-b-[32px] phone:px-[22px] phone:pb-8 phone:pt-7 rounded-[36px] bg-primary-950 px-10 pt-9 pb-10 dark:bg-primary-700">
                                    <Brand shop={shop} />
                                    <Heading
                                        className={`font-mail phone:text-[38px] m-0 mt-[38px] text-[46px] font-extrabold break-words text-white ${isRightToLeft ? 'leading-[1.3]' : 'leading-[1.02] tracking-[-1.2px]'}`}
                                    >
                                        <UnbrokenEmailWord text={title} />
                                    </Heading>
                                </Section>
                            </Section>
                            <Section className="phone:rounded-b-[32px] phone:px-[22px] phone:pb-[30px] phone:pt-7 rounded-b-[36px] bg-white px-10 pt-9 pb-[34px] dark:bg-primary-950">
                                {children}
                            </Section>
                            <Foot shop={shop} />
                        </Container>
                    </Section>
                </Body>
            </MailTailwind>
        </Html>
    );
}
