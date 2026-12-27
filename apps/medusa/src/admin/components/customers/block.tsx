import { Container, Heading, Text } from '@medusajs/ui';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

import { NotRead } from '~/admin/components/not-read';
import {
    type PersonPage,
    type PersonPages,
    usePerson,
} from '~/admin/lib/customers/api';
import { hasFailed } from '~/admin/lib/fresh';

interface BlockProps {
    readonly children: ReactNode;
    readonly extra?: ReactNode;
    readonly title: string;
}

export function Block({ children, extra, title }: BlockProps) {
    return (
        <Container className="divide-y p-0">
            <div className="flex items-center justify-between gap-x-4 px-6 py-4">
                <Heading level="h2">{title}</Heading>
                {extra}
            </div>
            {children}
        </Container>
    );
}

export function Line({ children }: { readonly children: ReactNode }) {
    return (
        <Text className="px-6 py-4" size="small">
            {children}
        </Text>
    );
}

export function Row({
    children,
    label,
}: {
    readonly children: ReactNode;
    readonly label: string;
}) {
    return (
        <div className="grid grid-cols-2 gap-x-4 px-6 py-4">
            <Text asChild size="small" weight="plus">
                <dt>{label}</dt>
            </Text>
            <Text asChild size="small">
                <dd>
                    <bdi>{children}</bdi>
                </dd>
            </Text>
        </div>
    );
}

interface PersonBlockProps {
    readonly children: (page: PersonPage) => ReactNode;
    readonly extra?: (page: PersonPage) => ReactNode;
    readonly pages?: PersonPages;
    readonly person: string;
    readonly title: string;
}

export function PersonBlock({
    children,
    extra,
    pages,
    person,
    title,
}: PersonBlockProps) {
    const { t } = useTranslation('customers');
    const query = usePerson(person, pages);
    const { data } = query;
    if (data === undefined || hasFailed(query)) {
        return (
            <Block title={title}>
                <NotRead className="px-6 py-4" query={query} />
            </Block>
        );
    }
    return data === null ? (
        <Block title={title}>
            <Line>{t('gone')}</Line>
        </Block>
    ) : (
        <Block extra={extra?.(data)} title={title}>
            {children(data)}
        </Block>
    );
}
