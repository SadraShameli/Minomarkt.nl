import type { ReactNode } from 'react';
import {
    Button,
    Column,
    Heading,
    Img,
    Link,
    Row,
    Section,
    Text,
} from 'react-email';

import { amountText } from '@minomarkt/shared/amounts';
import type { Photo } from '@minomarkt/shared/shapes/catalogue';
import type { Contact } from '@minomarkt/shared/shapes/people';

import type { ShopDetails } from '../define.ts';
import { type LinkAddress, onSite } from '../lib/addresses.ts';
import { photoAddress } from '../lib/photo-address.ts';
import { fullName, type MailDish } from '../lib/values.ts';

export const LETTERS = 'break-words font-mail text-primary-950 dark:text-primary-50';
export const QUIET = 'font-mail text-primary-900 dark:text-primary-300';
export const LINE =
    'border-0 border-t border-solid border-primary-200 dark:border-primary-800';

interface Children {
    children: ReactNode;
}

interface Target extends Children {
    href: string;
}

export interface Fact {
    href?: string;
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

export function Greeting({ name }: { name: string }) {
    return <Paragraph>{name ? `Hallo ${name},` : 'Hallo,'}</Paragraph>;
}

export function SmallPrint({ children }: Children) {
    return (
        <Text className={`m-0 mb-[18px] text-[17px] leading-[1.5] ${LETTERS}`}>
            {children}
        </Text>
    );
}

export function Title({ children }: Children) {
    return (
        <Heading
            as="h2"
            className={`m-0 mb-3.5 mt-[34px] text-[28px] font-extrabold leading-[1.15] tracking-[-0.5px] ${LETTERS}`}
        >
            {children}
        </Heading>
    );
}

export function Subheading({ children }: Children) {
    return (
        <Heading
            as="h3"
            className={`m-0 mb-1.5 mt-[30px] text-[20px] font-extrabold leading-[1.2] ${LETTERS}`}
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
        <Section className="pb-[26px] pt-1.5">
            <Button
                className="rounded-[99px] bg-primary-950 px-[30px] py-[18px] font-mail text-[19px] font-bold text-white dark:bg-primary-50 dark:text-primary-950"
                href={href}
            >
                {children}
            </Button>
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
        <Section className="mb-[18px] rounded-[24px] bg-primary-100 px-6 py-5 dark:bg-primary-900">
            {title && (
                <Text
                    className={`m-0 mb-1 text-[16px] leading-[1.35] ${QUIET}`}
                >
                    {title}
                </Text>
            )}
            <Text
                className={`m-0 whitespace-pre-line text-[20px] font-bold leading-[1.4] ${LETTERS}`}
            >
                {children}
            </Text>
        </Section>
    );
}

export function Facts({ rows }: { rows: readonly Fact[] }) {
    return (
        <Section className="pb-6">
            {rows.map(({ href, label, value }, position) => (
                <Row key={position}>
                    <Column
                        className={`w-[46%] py-[11px] pr-3 align-top text-[17px] leading-[1.35] phone:w-[40%] ${QUIET} ${LINE}`}
                    >
                        {label}:{' '}
                    </Column>
                    <Column
                        className={`whitespace-pre-line py-[11px] align-top text-[17px] font-bold leading-[1.35] ${LETTERS} ${LINE}`}
                    >
                        {href ? <TextLink href={href}>{value}</TextLink> : value}
                    </Column>
                </Row>
            ))}
        </Section>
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
            className="block rounded-[16px] bg-primary-200 phone:h-[54px] phone:w-[54px] dark:bg-primary-900"
            height="68"
            src={photoAddress(photo, shop)}
            width="68"
        />
    );
}

export function Dish({ dish, shop }: { dish: MailDish; shop: ShopDetails }) {
    const card = 'font-mail text-primary-950 dark:text-primary-50';

    return (
        <Section className="mb-6 rounded-[24px] bg-primary-200 px-6 py-5 dark:bg-primary-900">
            <Row>
                {dish.photo && (
                    <Column className="w-[68px] pr-4 align-middle phone:w-[54px]">
                        <DishPhoto photo={dish.photo} shop={shop} />
                    </Column>
                )}
                <Column className="align-middle">
                    <Text
                        className={`m-0 text-[20px] font-extrabold leading-[1.25] ${card}`}
                    >
                        {dish.name}
                    </Text>
                    {dish.choices.map((choice) => (
                        <Text
                            className={`m-0 mt-1 text-[16px] leading-[1.35] ${QUIET}`}
                            key={choice}
                        >
                            {choice}
                        </Text>
                    ))}
                    {dish.priceCents !== null && (
                        <Text
                            className={`m-0 mt-1 text-[18px] font-bold leading-[1.3] ${card}`}
                        >
                            {amountText(dish.priceCents)}
                        </Text>
                    )}
                </Column>
            </Row>
        </Section>
    );
}

export function DishLinks({
    links,
    shop,
}: {
    links: readonly DishLink[];
    shop: ShopDetails;
}) {
    return (
        <Section className="pb-6">
            {links.map(({ href, photo, text }) => (
                <Row key={href}>
                    {photo && (
                        <Column
                            className={`w-[68px] py-3 pr-[14px] align-middle phone:w-[54px] phone:pr-2.5 ${LINE}`}
                        >
                            <DishPhoto photo={photo} shop={shop} />
                        </Column>
                    )}
                    <Column
                        className={`py-3 align-middle font-mail text-[18px] leading-[1.3] ${LINE}`}
                    >
                        <TextLink href={href}>{text}</TextLink>
                    </Column>
                </Row>
            ))}
        </Section>
    );
}

export function ContactDetails({ contact }: { contact: Contact }) {
    const lines = [fullName(contact), contact.phone, contact.email]
        .filter(Boolean)
        .join('\n');

    return (
        <>
            <Subheading>Contactgegevens</Subheading>
            <Text
                className={`m-0 mb-[18px] whitespace-pre-line text-[18px] leading-[1.5] ${LETTERS}`}
            >
                {lines}
            </Text>
        </>
    );
}

export function OrderAgain({
    address,
    shop,
}: {
    address: LinkAddress;
    shop: ShopDetails;
}) {
    return (
        <Paragraph>
            Zin in hetzelfde?{' '}
            <TextLink href={onSite(address, shop)}>Bestel dit opnieuw</TextLink>
        </Paragraph>
    );
}

export function OrderHelp({ shop }: { shop: ShopDetails }) {
    return (
        <Paragraph>
            Als je hulp nodig hebt met je bestelling, neem dan contact met ons
            op via <TextLink href={`mailto:${shop.email}`}>{shop.email}</TextLink>.
        </Paragraph>
    );
}

export function ReplyHelp() {
    return (
        <Paragraph>
            Als je vragen hebt, reageer dan op deze e-mail en wij helpen je
            verder.
        </Paragraph>
    );
}

export function RefundReceipt({
    address,
    shop,
}: {
    address: LinkAddress;
    shop: ShopDetails;
}) {
    return (
        <Paragraph>
            De bon van je terugbetaling staat bij je bestelling zodra hij klaar
            is.{' '}
            <TextLink href={onSite(address, shop)}>
                Bekijk je bestelling
            </TextLink>
        </Paragraph>
    );
}
