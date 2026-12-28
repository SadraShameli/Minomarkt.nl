import { Button, Container, Copy, Heading, Text } from '@medusajs/ui';
import { momentText } from '@minomarkt/shared/format';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { z } from 'zod';

import { useConfirmedAction } from '~/admin/components/access/use-confirmed-action';

import { useOrderingState } from './ordering-switch';

const PassLink = z.object({
    address: z.url({ protocol: /^https?$/ }),
    until: z.string(),
});

type PassLink = z.infer<typeof PassLink>;

export function OrderPass() {
    const [link, setLink] = useState<PassLink | null>(null);
    const { data } = useOrderingState();
    const { isRunning, run } = useConfirmedAction();
    const { t } = useTranslation('settings');

    async function make(): Promise<void> {
        const made = await run({
            address: '/admin/shop/ordering/pass',
            title: t('orderPass.allow'),
        });
        if (made.isDone) {
            setLink(PassLink.parse(made.answer));
        }
    }

    return data?.isOrderingOn === false ? (
        <Container className="flex flex-col items-start gap-y-4">
            <Heading level="h2">{t('orderPass.title')}</Heading>
            <Text>{t('orderPass.explanation')}</Text>
            {link !== null && (
                <div className="flex flex-col gap-y-2">
                    <Text size="small">
                        {t('orderPass.once', { time: momentText(link.until) })}
                    </Text>
                    <div className="flex items-center gap-x-2">
                        <Button asChild size="small" variant="secondary">
                            <a
                                href={link.address}
                                rel="noopener noreferrer"
                                target="_blank"
                            >
                                {t('orderPass.open')}
                            </a>
                        </Button>
                        <Copy content={link.address} />
                    </div>
                </div>
            )}
            <Button
                isLoading={isRunning}
                onClick={() => void make()}
                variant="secondary"
            >
                {t('orderPass.allow')}
            </Button>
        </Container>
    ) : null;
}
