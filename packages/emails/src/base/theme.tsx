import {
    Direction,
    directionOf,
    type Locale,
} from '@minomarkt/shared/values/locale';
import { COLORS } from '@minomarkt/theme/colors';
import { Fragment } from 'react';
import { Heading, Img, Link, Section, Text } from 'react-email';

import type { ShopDetails } from '../define.ts';
import { LeftToRight } from '../layout/lines.tsx';
import {
    MAIL_LETTERS,
    MAIL_LETTERS_EXTENDED,
    onSite,
    pageOnSite,
} from '../lib/addresses.ts';
import type { MailTheme } from './mail-theme.ts';

export interface FrameDetails {
    readonly locale: Locale;
    readonly shop: ShopDetails;
}

interface FrameProps {
    readonly details: FrameDetails;
    readonly title: string;
}

const OUTLOOK_LETTERS =
    '<!--[if mso]><style>*{font-family:Arial,sans-serif !important}</style><![endif]-->';
const LETTERS =
    "font-family:'Gabarito';font-style:normal;font-weight:400 900;mso-font-alt:'Arial'";
const EXTENDED_LETTERS =
    'U+100-2BA, U+2BD-2C5, U+2C7-2CC, U+2CE-2D7, U+2DD-2FF, U+1D00-1DBF, U+1E00-1E9F, U+1EF2-1EFF, U+2020, U+20A0-20AB, U+20AD-20C4, U+2113, U+2C60-2C7F, U+A720-A7FF';
const EMAIL_WORD = 'e-mailadres';
const FOOT =
    'm-0 mb-1 font-mail text-[16px] leading-[1.5] text-primary-900 dark:text-primary-50';

function ownLetters({ shop }: FrameDetails): string {
    return [
        `@font-face{${LETTERS};src:url(${onSite(MAIL_LETTERS, shop)}) format('woff2')}`,
        `@font-face{${LETTERS};src:url(${onSite(MAIL_LETTERS_EXTENDED, shop)}) format('woff2');unicode-range:${EXTENDED_LETTERS}}`,
        "*{font-family:'Gabarito',Arial,Helvetica,sans-serif}",
    ].join('');
}

export const theme = {
    colors: {},
    looks: {
        body: 'font-mail m-0 bg-primary-100 p-0 dark:bg-primary-950',
        button: 'font-mail rounded-[99px] bg-primary-950 px-[30px] py-[18px] text-center text-[19px] font-bold text-white dark:bg-primary-50 dark:text-primary-950',
        card: 'phone:rounded-b-[32px] phone:px-[22px] phone:pb-[30px] phone:pt-7 rounded-b-[36px] bg-white px-10 pt-9 pb-[34px] dark:bg-primary-950',
        code: '',
        codeBox: '',
        codeNote: '',
        codePrompt: '',
        column: 'max-w-[600px]',
        page: 'phone:p-0 bg-primary-100 px-4 py-8 dark:bg-primary-950',
    },
    style: ownLetters,
    tailwind: {
        theme: {
            extend: {
                colors: COLORS,
                fontFamily: { mail: 'Gabarito, Arial, Helvetica, sans-serif' },
                screens: { phone: { raw: '(max-width: 480px)' } },
            },
        },
    },
} satisfies MailTheme;

function UnbrokenEmailWord({ text }: { readonly text: string }) {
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

function Brand({ locale, shop }: FrameDetails) {
    return (
        <Link
            className="font-mail inline-block text-[24px] font-extrabold text-white no-underline"
            href={pageOnSite('/', shop, locale)}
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

export function Top({ details: { locale, shop }, title }: FrameProps) {
    const direction = directionOf(locale);
    const isRightToLeft = direction === Direction.RightToLeft;

    return (
        <>
            <div dangerouslySetInnerHTML={{ __html: OUTLOOK_LETTERS }} />
            <Section
                className="phone:rounded-none rounded-t-[36px] bg-white dark:bg-primary-950"
                dir={direction}
            >
                <Section
                    className="phone:rounded-t-none phone:rounded-b-[32px] phone:px-[22px] phone:pb-8 phone:pt-7 rounded-[36px] bg-primary-950 px-10 pt-9 pb-10 dark:bg-primary-700"
                    dir={direction}
                >
                    <Brand locale={locale} shop={shop} />
                    <Heading
                        className={`font-mail phone:text-[38px] m-0 mt-[38px] text-[46px] font-extrabold break-words text-white ${isRightToLeft ? 'leading-[1.3]' : 'leading-[1.02] tracking-[-1.2px]'}`}
                    >
                        <UnbrokenEmailWord text={title} />
                    </Heading>
                </Section>
            </Section>
        </>
    );
}

export function Foot({ details: { locale, shop } }: FrameProps) {
    const { address, email, kvk, name, phone } = shop;
    const where = [address.street, address.city].filter(Boolean).join(', ');

    return (
        <Section className="phone:px-[22px] phone:pb-10 phone:pt-[26px] px-10 pt-7 pb-5 text-center">
            <Text className="font-mail m-0 mb-1 text-[17px] leading-[1.5] font-bold text-primary-950 dark:text-primary-50">
                {name}
            </Text>
            {where && (
                <Text className={FOOT}>
                    <LeftToRight locale={locale} text={where} />
                </Text>
            )}
            {(phone || email) && (
                <Text className={FOOT}>
                    {phone && <LeftToRight locale={locale} text={phone} />}
                    {phone && email && ' · '}
                    {email && (
                        <Link
                            className="text-primary-900 underline dark:text-primary-50"
                            href={`mailto:${email}`}
                        >
                            <LeftToRight locale={locale} text={email} />
                        </Link>
                    )}
                </Text>
            )}
            {kvk && (
                <Text className={FOOT}>
                    <LeftToRight locale={locale} text={`KvK ${kvk}`} />
                </Text>
            )}
        </Section>
    );
}
