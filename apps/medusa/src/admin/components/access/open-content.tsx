import { Button, Container, Heading, Text } from '@medusajs/ui';
import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { z } from 'zod';

import { askShop } from './ask-shop.ts';
import { OwnerOnly } from './owner-only.tsx';

const LINK = '/admin/shop/content-link';

const Link = z.object({ address: z.url({ protocol: /^https?$/ }) });

interface OpenContentProps {
    readonly state?: string;
}

function Opening({ state }: OpenContentProps) {
    const [hasFailed, setHasFailed] = useState(false);
    const { t } = useTranslation('access');

    const open = useCallback(async () => {
        setHasFailed(false);
        try {
            const body = state === undefined ? undefined : { state };
            const asked = await askShop(LINK, { body });
            if (asked.isDone) {
                window.location.replace(Link.parse(asked.answer).address);
                return;
            }
        } catch {
            setHasFailed(true);
            return;
        }
        setHasFailed(true);
    }, [state]);

    useEffect(() => {
        void open();
    }, [open]);

    return hasFailed ? (
        <div className="flex flex-col items-start gap-y-4">
            <Text>{t('content.failed')}</Text>
            <Button onClick={() => void open()} variant="secondary">
                {t('content.retry')}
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
                <Opening state={state} />
            )}
        </Container>
    );
}
