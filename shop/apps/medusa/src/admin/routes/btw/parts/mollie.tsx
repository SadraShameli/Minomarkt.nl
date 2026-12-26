import { Button, Container, Heading, Text } from '@medusajs/ui';
import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import type { Period } from '../../../../workflows/reports/read/period.ts';
import {
    addressOf,
    REPORTS_KEY,
} from '../../../components/reports/read-report.ts';
import { Report } from '../../../components/reports/report.tsx';

const ADDRESS = '/admin/shop/tax/mollie';

export function Mollie({ period }: { readonly period: Period | null }) {
    const { t } = useTranslation('reports');
    const client = useQueryClient();
    const [asked, setAsked] = useState<Period | null>(null);
    const isShown =
        asked !== null &&
        asked.from === period?.from &&
        asked.to === period.to;

    async function compare(): Promise<void> {
        setAsked(period);
        await client.invalidateQueries({
            queryKey: [...REPORTS_KEY, addressOf(ADDRESS, { ...period })],
        });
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
