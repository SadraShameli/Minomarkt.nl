import { StatusBadge, Text } from '@medusajs/ui';
import { useTranslation } from 'react-i18next';

import { useMomentText } from './block.tsx';
import type { Telegram as TelegramStatus } from './read-status.ts';

export function BotState({
    bot: { connection, id, lastError, lastErrorAt, lastUpdateAt, name, waiting },
}: {
    readonly bot: TelegramStatus['bots'][number];
}) {
    const { t } = useTranslation('settings');
    const momentText = useMomentText();
    return (
        <div className="flex flex-col items-start gap-y-1">
            <Text size="small" weight="plus">
                {name === null ? id : `@${name}`}
            </Text>
            <StatusBadge
                color={connection === 'connected' ? 'green' : 'orange'}
            >
                {t(`notices.telegram.${connection}`)}
            </StatusBadge>
            <Text size="small">
                {t('status.lastUpdate', { time: momentText(lastUpdateAt) })}
            </Text>
            {waiting !== null && (
                <Text size="small">
                    {t('notices.telegram.waiting', { number: waiting })}
                </Text>
            )}
            {lastError !== null && (
                <Text size="small">
                    {t('notices.telegram.lastError', {
                        error: `${lastError} (${momentText(lastErrorAt)})`,
                    })}
                </Text>
            )}
        </div>
    );
}

export function Telegram({ bots, chats }: TelegramStatus) {
    const { t } = useTranslation('settings');
    const momentText = useMomentText();
    return (
        <div className="flex flex-col gap-y-4">
            {bots.map((bot) => (
                <BotState bot={bot} key={bot.id} />
            ))}
            <ul>
                {chats.map(({ fault, id, label, lastSentAt, on }) => (
                    <li key={id}>
                        <Text size="small">
                            {label}: {t(on ? 'words.on' : 'words.off')}.{' '}
                            {t('status.lastSent', {
                                time: momentText(lastSentAt),
                            })}
                            {fault !== null && ` ${t('status.chatFault')}`}
                        </Text>
                    </li>
                ))}
            </ul>
        </div>
    );
}
