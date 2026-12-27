import { amountText } from '@minomarkt/shared/amounts';
import { isolated } from '@minomarkt/shared/isolated';
import type { Photo } from '@minomarkt/shared/shapes/catalogue';
import type { Contact } from '@minomarkt/shared/shapes/people';
import {
    DEFAULT_LOCALE,
    Direction,
    directionOf,
    type Locale,
} from '@minomarkt/shared/values/locale';
import type { ReactNode } from 'react';
import { Column, Heading, Img, Link, Row, Section, Text } from 'react-email';

import { MailButton } from '../base/mail-button.tsx';
import { Written } from '../base/written.tsx';
import type { ShopDetails } from '../define.ts';
import { type LinkAddress, pageOnSite } from '../lib/addresses.ts';
import { photoAddress } from '../lib/photo-address.ts';
import { Edge, paddingAt } from '../lib/sides.ts';
import { textIn } from '../lib/text-in.ts';
import { fullName, type MailDish } from '../lib/values.ts';
import { LeftToRight, Lines } from './lines.tsx';

export const LETTERS =
    'break-words font-mail text-primary-950 dark:text-primary-50';
export const QUIET = 'font-mail text-primary-900 dark:text-primary-300';
export const ON_CARD = 'font-mail text-primary-900 dark:text-primary-50';
export const LINE =
    'border-0 border-t border-solid border-primary-200 dark:border-primary-800';

interface Children {
    children: ReactNode;
}

interface Target extends Children {
    href: string;
}

interface InLanguage {
    locale?: Locale | undefined;
}

interface ToOrder extends InLanguage {
    address: LinkAddress;
    shop: ShopDetails;
}

export interface Fact {
    href?: string | undefined;
    isLatin?: boolean;
    label: string;
    value: string;
}

export interface DishLink {
    href: string;
    photo: Photo | null;
    text: string;
}

export function Paragraph({ children }: Children) {
    return (
        <Text className={`m-0 mb-[18px] text-[18px] leading-[1.5] ${LETTERS}`}>
            {children}
        </Text>
    );
}

export function Greeting({
    locale = DEFAULT_LOCALE,
    name,
}: InLanguage & { name: string }) {
    const t = textIn(locale, 'frame');

    return (
        <Paragraph>
            {name ? t('greeting', { name }) : t('greetingWithoutName')}
        </Paragraph>
    );
}

export function SmallPrint({ children }: Children) {
    return (
        <Text className={`m-0 mb-[18px] text-[17px] leading-[1.5] ${LETTERS}`}>
            {children}
        </Text>
    );
}

export function Title({
    children,
    line,
    locale = DEFAULT_LOCALE,
}: Children & InLanguage & { line?: ReactNode }) {
    const height =
        directionOf(locale) === Direction.RightToLeft
            ? 'leading-[1.3]'
            : 'leading-[1.15] tracking-[-0.5px]';

    return (
        <>
            <Heading
                as="h2"
                className={`m-0 mt-[34px] text-[28px] font-extrabold ${height} ${line ? '' : 'mb-3.5'} ${LETTERS}`}
            >
                {children}
            </Heading>
            {line && (
                <Text
                    className={`m-0 mb-3.5 pt-2 text-[17px] leading-[1.4] ${QUIET}`}
                >
                    {line}
                </Text>
            )}
        </>
    );
}

export function Subheading({ children }: Children) {
    return (
        <Heading
            as="h3"
            className={`m-0 mt-[30px] mb-1.5 text-[20px] leading-[1.2] font-extrabold ${LETTERS}`}
        >
            {children}
        </Heading>
    );
}

export function TextLink({ children, href }: Target) {
    return (
        <Link
            className="font-bold text-primary-700 underline dark:text-primary-300"
            href={href}
        >
            {children}
        </Link>
    );
}

export function Action({ children, href }: Target) {
    return (
        <Section className="mt-1.5 mb-[26px]">
            <MailButton href={href}>{children}</MailButton>
        </Section>
    );
}

export function Quote({
    children,
    title,
}: {
    children: string;
    title?: string;
}) {
    return (
        <Section className="rounded-[24px] bg-primary-100 px-6 py-5 dark:bg-primary-900">
            {title && (
                <Text
                    className={`m-0 mb-1 text-[16px] leading-[1.35] ${QUIET}`}
                >
                    {title}
                </Text>
            )}
            <Written
                className={`m-0 text-[20px] leading-[1.4] font-bold ${LETTERS}`}
                text={children}
            />
        </Section>
    );
}

export function Facts({
    hasColons = true,
    hasGap = true,
    locale = DEFAULT_LOCALE,
    rows,
}: InLanguage & {
    hasColons?: boolean | undefined;
    hasGap?: boolean;
    rows: readonly Fact[];
}) {
    return (
        <table
            border={0}
            cellPadding={0}
            cellSpacing={0}
            className={hasGap ? 'mb-6' : undefined}
            dir={directionOf(locale)}
            role="presentation"
            width="100%"
        >
            <tbody>
                {rows.map(({ href, isLatin, label, value }, position) => (
                    <tr key={position}>
                        <td
                            className={`phone:w-[36%] w-[46%] py-[11px] ${paddingAt(Edge.End, '3', locale)} align-top text-[17px] leading-[1.35] ${QUIET} ${LINE}`}
                        >
                            {hasColons ? `${label}:` : label}{' '}
                        </td>
                        <td
                            className={`py-[11px] align-top text-[17px] leading-[1.35] font-bold ${LETTERS} ${LINE}`}
                        >
                            {href ? (
                                <TextLink href={href}>{value}</TextLink>
                            ) : isLatin ? (
                                <LeftToRight locale={locale} text={value} />
                            ) : (
                                <Lines
                                    text={
                                        directionOf(locale) ===
                                        Direction.RightToLeft
                                            ? value
                                            : isolated(value, locale)
                                    }
                                />
                            )}
                        </td>
                    </tr>
                ))}
            </tbody>
        </table>
    );
}

export function Card({
    locale = DEFAULT_LOCALE,
    rows,
}: InLanguage & { rows: readonly Fact[] }) {
    return (
        <table
            border={0}
            cellPadding={0}
            cellSpacing={0}
            className="mb-3.5"
            dir={directionOf(locale)}
            role="presentation"
            width="100%"
        >
            <tbody>
                <tr>
                    <td className="phone:px-5 phone:pb-[18px] phone:pt-5 rounded-[24px] bg-primary-200 px-[26px] pt-6 pb-[22px] dark:bg-primary-900">
                        {rows.map(({ isLatin, label, value }, position) => (
                            <div
                                className={position > 0 ? 'pt-[18px]' : 'pt-0'}
                                key={label}
                            >
                                <p
                                    className={`m-0 mb-1 text-[16px] leading-[1.35] ${ON_CARD}`}
                                >
                                    {label}:
                                </p>
                                <p
                                    className={`m-0 leading-[1.25] font-extrabold ${
                                        position > 0
                                            ? 'text-[19px]'
                                            : 'text-[23px]'
                                    } ${LETTERS}`}
                                >
                                    {isLatin ? (
                                        <LeftToRight
                                            locale={locale}
                                            text={value}
                                        />
                                    ) : (
                                        <Lines text={value} />
                                    )}
                                </p>
                            </div>
                        ))}
                    </td>
                </tr>
            </tbody>
        </table>
    );
}

export function DishPhoto({
    photo,
    shop,
}: {
    photo: Photo;
    shop: ShopDetails;
}) {
    return (
        <Img
            alt=""
            className="phone:h-[54px] phone:w-[54px] block rounded-[16px] bg-primary-200 dark:bg-primary-900"
            height="68"
            src={photoAddress(photo, shop)}
            width="68"
        />
    );
}

export function Dish({
    dish,
    locale = DEFAULT_LOCALE,
    shop,
}: InLanguage & { dish: MailDish; shop: ShopDetails }) {
    const card = 'font-mail text-primary-950 dark:text-primary-50';

    return (
        <Section className="mb-6 rounded-[24px] bg-primary-200 px-6 py-5 dark:bg-primary-900">
            <Row dir={directionOf(locale)}>
                {dish.photo && (
                    <Column
                        className={`phone:w-[54px] w-[68px] ${paddingAt(Edge.End, '4', locale)} align-middle`}
                    >
                        <DishPhoto photo={dish.photo} shop={shop} />
                    </Column>
                )}
                <Column className="align-middle">
                    <Text
                        className={`m-0 text-[20px] leading-[1.25] font-extrabold ${card}`}
                    >
                        {dish.name}
                    </Text>
                    {dish.choices.map((choice) => (
                        <Text
                            className={`m-0 mt-1 text-[16px] leading-[1.35] ${ON_CARD}`}
                            key={choice}
                        >
                            {choice}
                        </Text>
                    ))}
                    {dish.priceCents !== null && (
                        <Text
                            className={`m-0 mt-1 text-[18px] leading-[1.3] font-bold ${card}`}
                        >
                            {amountText(dish.priceCents, { locale })}
                        </Text>
                    )}
                </Column>
            </Row>
        </Section>
    );
}

export function DishLinks({
    links,
    locale = DEFAULT_LOCALE,
    shop,
}: InLanguage & {
    links: readonly DishLink[];
    shop: ShopDetails;
}) {
    return (
        <Section className="pb-6">
            {links.map(({ href, photo, text }) => (
                <Row dir={directionOf(locale)} key={href}>
                    {photo && (
                        <Column
                            className={`phone:w-[54px] phone:${paddingAt(Edge.End, '2.5', locale)} w-[68px] py-3 ${paddingAt(Edge.End, '[14px]', locale)} align-middle ${LINE}`}
                        >
                            <DishPhoto photo={photo} shop={shop} />
                        </Column>
                    )}
                    <Column
                        className={`font-mail py-3 align-middle text-[18px] leading-[1.3] ${LINE}`}
                    >
                        <TextLink href={href}>{text}</TextLink>
                    </Column>
                </Row>
            ))}
        </Section>
    );
}

export function ContactDetails({
    contact,
    locale = DEFAULT_LOCALE,
}: InLanguage & { contact: Contact }) {
    const name = fullName(contact);
    const reach = [contact.phone, contact.email].filter(Boolean).join('\n');

    return (
        <>
            <Subheading>{textIn(locale, 'order')('contact')}</Subheading>
            <Text
                className={`m-0 mb-[18px] text-[18px] leading-[1.5] ${LETTERS}`}
            >
                {name && <span dir="auto">{name}</span>}
                {name && reach && <br />}
                {reach && <LeftToRight locale={locale} text={reach} />}
            </Text>
        </>
    );
}

export function OrderAgain({
    address,
    locale = DEFAULT_LOCALE,
    shop,
}: ToOrder) {
    return (
        <Paragraph>
            {textIn(locale, 'order').rich('again', {
                link: (words) => (
                    <TextLink href={pageOnSite(address, shop, locale)}>
                        {words}
                    </TextLink>
                ),
            })}
        </Paragraph>
    );
}

export function LastParagraph({ children }: Children) {
    return (
        <Section className="pt-2">
            <Paragraph>{children}</Paragraph>
        </Section>
    );
}

export function OrderHelp({
    locale = DEFAULT_LOCALE,
    shop,
}: InLanguage & { shop: ShopDetails }) {
    return (
        <LastParagraph>
            {textIn(locale, 'order').rich('help', {
                email: shop.email,
                link: (words) => (
                    <span dir="ltr">
                        <TextLink href={`mailto:${shop.email}`}>
                            {words}
                        </TextLink>
                    </span>
                ),
            })}
        </LastParagraph>
    );
}

export function ReplyHelp({ locale = DEFAULT_LOCALE }: InLanguage) {
    return <LastParagraph>{textIn(locale, 'order')('reply')}</LastParagraph>;
}

export function RefundedOrder({
    address,
    locale = DEFAULT_LOCALE,
    shop,
}: ToOrder) {
    return (
        <Paragraph>
            {textIn(locale, 'order').rich('refunded', {
                link: (words) => (
                    <TextLink href={pageOnSite(address, shop, locale)}>
                        {words}
                    </TextLink>
                ),
            })}
        </Paragraph>
    );
}
