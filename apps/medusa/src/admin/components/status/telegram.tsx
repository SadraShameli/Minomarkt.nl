import { StatusBadge, Text } from '@medusajs/ui';
import { useTranslation } from 'react-i18next';

import { useMomentText } from './block.tsx';
import type { Telegram as TelegramStatus } from './read-status.ts';

export function Telegram({ bots, chats }: TelegramStatus) {
    const { t } = useTranslation('settings');
    const momentText = useMomentText();
    return (
        <div className="flex flex-col gap-y-4">
            {bots.map((bot) => (
                <div className="flex flex-col items-start gap-y-1" key={bot.id}>
                    <Text size="small" weight="plus">
                        {bot.name === null ? bot.id : `@${bot.name}`}
                    </Text>
                    <StatusBadge
                        color={
                            bot.connection === 'connected' ? 'green' : 'orange'
                        }
                    >
                        {t(`notices.telegram.${bot.connection}`)}
                    </StatusBadge>
                    <Text size="small">
                        {t('status.lastUpdate', {
                            time: momentText(bot.lastUpdateAt),
                        })}
                    </Text>
                    {bot.waiting !== null && (
                        <Text size="small">
                            {t('notices.telegram.waiting', {
                                number: bot.waiting,
                            })}
                        </Text>
                    )}
                    {bot.lastError !== null && (
                        <Text size="small">
                            {t('notices.telegram.lastError', {
                                error: `${bot.lastError} (${momentText(bot.lastErrorAt)})`,
                            })}
                        </Text>
                    )}
                </div>
            ))}
            <ul>
                {chats.map(({ fault, id, label, lastSentAt, on }) => (
                    <li key={id}>
                        <Text size="small">
                            {label}: {t(on ? 'versions.on' : 'versions.off')}.{' '}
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
