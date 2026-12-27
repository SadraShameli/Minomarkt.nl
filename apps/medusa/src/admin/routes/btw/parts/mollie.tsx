import { Button, Container, Heading, Text } from '@medusajs/ui';
import { useIsFetching, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { addressOf, REPORTS_KEY } from '~/admin/components/reports/read-report';
import { Report } from '~/admin/components/reports/report';
import type { Period } from '~/workflows/reports/read/period';

const ADDRESS = '/admin/shop/tax/mollie';

export function Mollie({ period }: { readonly period: Period | null }) {
    const { t } = useTranslation('reports');
    const client = useQueryClient();
    const queryKey = [...REPORTS_KEY, addressOf(ADDRESS, { ...period })];
    const isAsking = useIsFetching({ queryKey }) > 0;
    const [asked, setAsked] = useState<Period | null>(null);
    const isShown =
        asked !== null && asked.from === period?.from && asked.to === period.to;

    async function compare(): Promise<void> {
        setAsked(period);
        await client.invalidateQueries({ queryKey });
    }

    return (
        <>
            <Container className="flex flex-col items-start gap-y-3">
                <Heading level="h2">{t('tax.mollie')}</Heading>
                <Text className="text-ui-fg-subtle" size="small">
                    {t('tax.mollieHint')}
                </Text>
                <Button
                    disabled={period === null}
                    isLoading={isAsking}
                    onClick={() => void compare()}
                    size="small"
                    variant="secondary"
                >
                    {t(isShown ? 'tax.refresh' : 'tax.start')}
                </Button>
            </Container>
            {isShown && <Report address={ADDRESS} query={{ ...period }} />}
        </>
    );
}
