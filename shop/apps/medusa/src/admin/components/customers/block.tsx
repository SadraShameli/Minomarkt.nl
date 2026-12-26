import { Button, Container, Heading, Text } from '@medusajs/ui';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

import {
    type PersonPage,
    type PersonPages,
    usePerson,
} from '../../lib/customers/api.ts';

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
                <dd>{children}</dd>
            </Text>
        </div>
    );
}

export function Fault({ onRetry }: { readonly onRetry: () => void }) {
    const { t } = useTranslation('customers');
    return (
        <div className="flex flex-col items-start gap-y-4 px-6 py-4">
            <Text size="small">{t('failed')}</Text>
            <Button onClick={onRetry} size="small" variant="secondary">
                {t('retry')}
            </Button>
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
    const { data, isError, isPending, refetch } = usePerson(person, pages);
    if (isPending) {
        return (
            <Block title={title}>
                <Line>{t('loading')}</Line>
            </Block>
        );
    }
    if (isError) {
        return (
            <Block title={title}>
                <Fault onRetry={() => void refetch()} />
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
