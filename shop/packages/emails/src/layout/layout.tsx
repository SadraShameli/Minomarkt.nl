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
            className="inline-block font-mail text-[24px] font-extrabold text-white no-underline"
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
        <Section className="px-10 pb-5 pt-7 text-center phone:px-[22px] phone:pb-10 phone:pt-[26px]">
            <Text className="m-0 mb-1 font-mail text-[17px] font-bold leading-[1.5] text-primary-950 dark:text-primary-50">
                {name}
            </Text>
            {where && <Text className={FOOT}>{where}</Text>}
            {(phone || email) && (
                <Text className={FOOT}>
                    {phone}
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

export function Mail({ children, preview, shop, title }: MailProps) {
    return (
        <Html lang="nl">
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
                    className="m-0 bg-primary-100 p-0 font-mail dark:bg-primary-950"
                    lang="nl"
                >
                    <div
                        dangerouslySetInnerHTML={{ __html: OUTLOOK_LETTERS }}
                    />
                    <Preview useTitleTag={false}>{preview}</Preview>
                    <Section className="bg-primary-100 px-4 py-8 phone:p-0 dark:bg-primary-950">
                        <Container className="max-w-[600px]">
                            <Section className="rounded-t-[36px] bg-white phone:rounded-none dark:bg-primary-950">
                                <Section className="rounded-[36px] bg-primary-950 px-10 pb-10 pt-9 phone:rounded-t-none phone:rounded-b-[32px] phone:px-[22px] phone:pb-8 phone:pt-7 dark:bg-primary-700">
                                    <Brand shop={shop} />
                                    <Heading className="m-0 mt-[38px] break-words font-mail text-[46px] font-extrabold leading-[1.02] tracking-[-1.2px] text-white phone:text-[38px]">
                                        <UnbrokenEmailWord text={title} />
                                    </Heading>
                                </Section>
                            </Section>
                            <Section className="rounded-b-[36px] bg-white px-10 pb-[34px] pt-9 phone:rounded-b-[32px] phone:px-[22px] phone:pb-[30px] phone:pt-7 dark:bg-primary-950">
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
