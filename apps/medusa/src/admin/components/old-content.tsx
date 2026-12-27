import { Button, clx, InlineTip } from '@medusajs/ui';
import { dayOf, timeOf } from '@minomarkt/shared/dates';
import { momentText } from '@minomarkt/shared/format';
import type { UseQueryResult } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';

import { LIVE_MS, useAskAgain, useIsOld } from '~/admin/lib/fresh';

interface OldContentProps {
    readonly className?: string;
    readonly everyMs?: number | null;
    readonly query: Pick<
        UseQueryResult,
        'data' | 'dataUpdatedAt' | 'isError' | 'refetch'
    >;
}

function readText(updatedAt: Date): string {
    return dayOf(updatedAt) === dayOf(new Date())
        ? timeOf(updatedAt)
        : momentText(updatedAt.toISOString());
}

export function OldContent({
    className,
    everyMs = LIVE_MS,
    query: { data, dataUpdatedAt, isError, refetch },
}: OldContentProps) {
    const { t } = useTranslation('access');
    const { askAgain, isAsking } = useAskAgain(refetch);
    const isOld = useIsOld(dataUpdatedAt, everyMs);
    return data === undefined || !(isError || isOld) ? null : (
        <InlineTip
            className={clx(className)}
            label={t('old.label')}
            role="alert"
            variant="warning"
        >
            {t('old.text', { time: readText(new Date(dataUpdatedAt)) })}
            <Button
                isLoading={isAsking}
                onClick={() => void askAgain()}
                size="small"
                variant="transparent"
            >
                {t('reading.retry')}
            </Button>
        </InlineTip>
    );
}
