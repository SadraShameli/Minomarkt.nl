import { Button, clx, Text } from '@medusajs/ui';
import { useTranslation } from 'react-i18next';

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
    return (
        <div
            aria-busy={!isError}
            className={clx('flex flex-col items-start gap-y-4', className)}
            role={isError ? 'alert' : undefined}
        >
            <Text size="small">
                {isError ? (failed ?? t('reading.failed')) : t('reading.wait')}
            </Text>
            {isError && (
                <Button
                    onClick={() => void refetch()}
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
