import { Container, Heading, Text } from '@medusajs/ui';
import { momentText } from '@minomarkt/emails/lib/dutch';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

type Part<Content> =
    | { readonly content: Content; readonly isRead: true }
    | { readonly isRead: false };

interface BlockProps<Content> {
    readonly children: (content: Content) => ReactNode;
    readonly name: string;
    readonly part: Part<Content>;
}

export function Block<Content>({ children, name, part }: BlockProps<Content>) {
    const { t } = useTranslation('settings');
    return (
        <Container className="flex flex-col gap-y-4">
            <Heading level="h2">{t(`status.blocks.${name}`)}</Heading>
            {part.isRead ? (
                children(part.content)
            ) : (
                <Text>{t('status.unread')}</Text>
            )}
        </Container>
    );
}

export function useMomentText(): (moment: string | null) => string {
    const { t } = useTranslation('settings');
    return (moment) =>
        moment === null ? t('staff.never') : momentText(moment);
}
