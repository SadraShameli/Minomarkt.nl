import type { ReactNode } from 'react';
import {
    Body,
    Container,
    Head,
    Heading,
    Html,
    Link,
    Preview,
    Section,
    Text,
} from 'react-email';

import type { ShopDetails } from '../define.ts';

interface MailProps {
    children: ReactNode;
    preview: string;
    shop: ShopDetails;
    title: string;
}

export function Mail({ children, preview, shop, title }: MailProps) {
    const { street, postcode, city } = shop.address;

    return (
        <Html lang="nl">
            <Head>
                <title>{title}</title>
            </Head>
            <Preview>{preview}</Preview>
            <Body>
                <Container>
                    <Section>
                        <Link href={shop.siteUrl}>{shop.name}</Link>
                        <Heading>{title}</Heading>
                    </Section>
                    <Section>{children}</Section>
                    <Section>
                        <Text>{shop.name}</Text>
                        <Text>
                            {street}, {postcode} {city}
                        </Text>
                        <Text>
                            {shop.phone} ·{' '}
                            <Link href={`mailto:${shop.email}`}>
                                {shop.email}
                            </Link>
                        </Text>
                        <Text>KvK {shop.kvk}</Text>
                    </Section>
                </Container>
            </Body>
        </Html>
    );
}
