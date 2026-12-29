import { Button, Container, Heading, Text } from '@medusajs/ui';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { z } from 'zod';

import { askShop } from './ask-shop';
import { OwnerOnly } from './owner-only';

const LINK = '/admin/shop/content-link';

const Link = z.object({ address: z.url({ protocol: /^https?$/ }) });

interface OpenContentProps {
    readonly state?: string;
}

async function openContent(state: string | undefined): Promise<boolean> {
    try {
        const body = state === undefined ? undefined : { state };
        const asked = await askShop(LINK, { body });
        if (asked.isDone) {
            window.location.replace(Link.parse(asked.answer).address);
        }
        return asked.isDone;
    } catch {
        return false;
    }
}

function Opening({ state }: OpenContentProps) {
    const [hasFailed, setHasFailed] = useState(false);
    const { t } = useTranslation('access');

    useEffect(() => {
        void openContent(state).then((isOpened) => setHasFailed(!isOpened));
    }, [state]);

    async function retry(): Promise<void> {
        setHasFailed(false);
        setHasFailed(!(await openContent(state)));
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

export function OpenContent({ state }: OpenContentProps) {
    const { t } = useTranslation('access');
    return (
        <Container className="flex flex-col gap-y-4">
            <Heading>{t('content.title')}</Heading>
            {state === undefined ? (
                <OwnerOnly instead={<Text>{t('content.ownerOnly')}</Text>}>
                    <Opening />
                </OwnerOnly>
            ) : (
                <Opening key={state} state={state} />
            )}
        </Container>
    );
}
