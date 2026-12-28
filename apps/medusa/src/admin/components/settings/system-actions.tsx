import { Button, Container, Heading, Text } from '@medusajs/ui';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { z } from 'zod';

import { useConfirmedAction } from '~/admin/components/access/use-confirmed-action';

const Refreshed = z.object({ unanswered: z.array(z.string()) });

function RefreshAction() {
    const { t } = useTranslation('settings');
    const [isEmptied, setIsEmptied] = useState<boolean | null>(null);
    const { isRunning: isAsking, run } = useConfirmedAction();

    async function start(): Promise<void> {
        setIsEmptied(null);
        const done = await run({
            address: '/admin/shop/system/refresh',
            title: t('system.refresh'),
        });
        if (done.isDone) {
            const { unanswered } = Refreshed.parse(done.answer);
            setIsEmptied(unanswered.length === 0);
        }
    }

    return (
        <div className="flex flex-col items-start gap-y-2">
            <Text size="small">{t('system.refreshExplanation')}</Text>
            <Button
                isLoading={isAsking}
                onClick={() => void start()}
                type="button"
                variant="secondary"
            >
                {t('system.refresh')}
            </Button>
            {isEmptied !== null && (
                <Text role="status" size="small">
                    {t(isEmptied ? 'system.emptied' : 'system.unanswered')}
                </Text>
            )}
        </div>
    );
}

export function SystemActions() {
    const { t } = useTranslation('settings');
    return (
        <Container className="flex flex-col gap-y-6">
            <Heading level="h2">{t('system.title')}</Heading>
            <RefreshAction />
        </Container>
    );
}
