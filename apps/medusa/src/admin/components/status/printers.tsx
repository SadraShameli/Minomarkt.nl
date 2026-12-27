import { StatusBadge, Text } from '@medusajs/ui';
import { useTranslation } from 'react-i18next';

import { useMomentText } from './block.tsx';
import type { Printer } from './read-status.ts';

export function Printers({
    printers,
}: {
    readonly printers: readonly Printer[];
}) {
    const { t } = useTranslation('settings');
    const momentText = useMomentText();
    return printers.length === 0 ? (
        <Text size="small">{t('status.noPrinters')}</Text>
    ) : (
        <ul className="flex flex-col gap-y-4">
            {printers.map((printer) => (
                <li
                    className="flex flex-col items-start gap-y-1"
                    key={printer.id}
                >
                    <Text size="small" weight="plus">
                        {printer.name} ({t(`status.papers.${printer.paper}`)})
                    </Text>
                    <StatusBadge color={printer.isOnline ? 'green' : 'orange'}>
                        {t(
                            printer.isOnline
                                ? 'status.online'
                                : 'status.silent',
                        )}
                    </StatusBadge>
                    <Text size="small">
                        {t('status.lastSeen', {
                            time: momentText(printer.lastSeenAt),
                        })}
                    </Text>
                    <Text size="small">
                        {t('status.prints', {
                            uncertain: printer.uncertain,
                            waiting: printer.waiting,
                        })}
                    </Text>
                    {printer.message !== null && (
                        <Text size="small">{printer.message}</Text>
                    )}
                </li>
            ))}
        </ul>
    );
}
