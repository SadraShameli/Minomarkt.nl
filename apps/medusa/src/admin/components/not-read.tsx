import { Button, clx, Text } from '@medusajs/ui';
import { useTranslation } from 'react-i18next';

import { useAskAgain } from '~/admin/lib/fresh';

interface NotReadProps {
    readonly className?: string;
    readonly failed?: string;
    readonly query: {
        readonly isError: boolean;
        readonly refetch: () => unknown;
    };
}

export function NotRead({
    className,
    failed,
    query: { isError, refetch },
}: NotReadProps) {
    const { t } = useTranslation('access');
    const { askAgain, isAsking } = useAskAgain(refetch);
    const isFailed = isError || isAsking;
    return (
        <div
            aria-busy={!isFailed}
            className={clx('flex flex-col items-start gap-y-4', className)}
            role={isFailed ? 'alert' : undefined}
        >
            <Text size="small">
                {isFailed ? (failed ?? t('reading.failed')) : t('reading.wait')}
            </Text>
            {isFailed && (
                <Button
                    isLoading={isAsking}
                    onClick={() => void askAgain()}
                    size="small"
                    type="button"
                    variant="secondary"
                >
                    {t('reading.retry')}
                </Button>
            )}
        </div>
    );
}
