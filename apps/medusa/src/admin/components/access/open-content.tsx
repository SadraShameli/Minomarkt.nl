import { Button, Container, Heading, Text } from '@medusajs/ui';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { z } from 'zod';

import { askShop } from './ask-shop';
import { OwnerOnly } from './owner-only';

const LINK = '/admin/shop/content-link';

const Link = z.object({ address: z.url({ protocol: /^https?$/ }) });

interface OpenContentProps {
    readonly asked?: string;
}

function bodyOf(asked: string) {
    const [state, place] = asked.split('~');
    return { place, state };
}

async function openContent(asked: string | undefined): Promise<boolean> {
    try {
        const body = asked === undefined ? undefined : bodyOf(asked);
        const answered = await askShop(LINK, { body });
        if (answered.isDone) {
            window.location.replace(Link.parse(answered.answer).address);
        }
        return answered.isDone;
    } catch {
        return false;
    }
}

function Opening({ asked }: OpenContentProps) {
    const [hasFailed, setHasFailed] = useState(false);
    const { t } = useTranslation('access');

    useEffect(() => {
        void openContent(asked).then((isOpened) => setHasFailed(!isOpened));
    }, [asked]);

    async function retry(): Promise<void> {
        setHasFailed(false);
        setHasFailed(!(await openContent(asked)));
    }

    return hasFailed ? (
        <div className="flex flex-col items-start gap-y-4">
            <Text>{t('content.failed')}</Text>
            <Button onClick={() => void retry()} variant="secondary">
                {t('reading.retry')}
            </Button>
        </div>
    ) : (
        <Text>{t('content.wait')}</Text>
    );
}

export function OpenContent({ asked }: OpenContentProps) {
    const { t } = useTranslation('access');
    return (
        <Container className="flex flex-col gap-y-4">
            <Heading>{t('content.title')}</Heading>
            {asked === undefined ? (
                <OwnerOnly instead={<Text>{t('content.ownerOnly')}</Text>}>
                    <Opening />
                </OwnerOnly>
            ) : (
                <Opening asked={asked} key={asked} />
            )}
        </Container>
    );
}
