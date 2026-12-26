import type { ReactNode } from 'react';
import { Button, Column, Heading, Link, Row, Section, Text } from 'react-email';

import type { Photo } from '@minomarkt/shared/shapes/catalogue';
import type { Contact } from '@minomarkt/shared/shapes/people';

import type { ShopDetails } from '../define.ts';
import { onSite, type LinkAddress } from '../lib/addresses.ts';
import { amountText } from '../lib/dutch.ts';
import { fullName, type MailDish } from '../lib/values.ts';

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

export function Paragraph({ children }: Children) {
    return <Text>{children}</Text>;
}

export function Greeting({ name }: { name: string }) {
    return <Paragraph>{name ? `Hallo ${name},` : 'Hallo,'}</Paragraph>;
}

export function SmallPrint({ children }: Children) {
    return <Text>{children}</Text>;
}

export function Subheading({ children }: Children) {
    return <Heading as="h2">{children}</Heading>;
}

export function TextLink({ children, href }: Target) {
    return <Link href={href}>{children}</Link>;
}

export function Action({ children, href }: Target) {
    return (
        <Section>
            <Button href={href}>{children}</Button>
        </Section>
    );
}

export function Quote({ children, title }: { children: string; title?: string }) {
    return (
        <Section>
            {title && <Text>{title}</Text>}
            <Text>{children}</Text>
        </Section>
    );
}

export function Facts({ rows }: { rows: readonly Fact[] }) {
    return (
        <Section>
            {rows.map(({ href, label, value }, position) => (
                <Row key={position}>
                    <Column>{label}</Column>
                    <Column>
                        {href ? <TextLink href={href}>{value}</TextLink> : value}
                    </Column>
                </Row>
            ))}
        </Section>
    );
}

export function Dish({ dish }: { dish: MailDish; shop: ShopDetails }) {
    return (
        <Section>
            <Text>{dish.name}</Text>
            {dish.choices.length > 0 && <Text>{dish.choices.join(', ')}</Text>}
            {dish.priceCents !== null && (
                <Text>{amountText(dish.priceCents)}</Text>
            )}
        </Section>
    );
}

export function ContactDetails({ contact }: { contact: Contact }) {
    const lines = [fullName(contact), contact.phone, contact.email].filter(Boolean);

    return (
        <>
            <Subheading>Contactgegevens</Subheading>
            {lines.map((line) => (
                <Paragraph key={line}>{line}</Paragraph>
            ))}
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

export interface DishLink {
    href: string;
    photo: Photo | null;
    text: string;
}

export function DishLinks({ links }: { links: readonly DishLink[] }) {
    return (
        <Section>
            {links.map(({ href, text }) => (
                <Row key={href}>
                    <Column>
                        <TextLink href={href}>{text}</TextLink>
                    </Column>
                </Row>
            ))}
        </Section>
    );
}
