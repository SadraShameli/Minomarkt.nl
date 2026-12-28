import { Button, Text } from '@medusajs/ui';
import { momentText } from '@minomarkt/shared/format';
import { MessageState } from '@minomarkt/shared/values/message-kinds';
import { useQueryClient } from '@tanstack/react-query';
import { useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';

import { useConfirmedAction } from '~/admin/components/access/use-confirmed-action';

import { type Messages, type ShopMessage, STATUS_KEY } from './read-status';

const ORDER = 'order';
const SHOWN_STATES: ReadonlySet<MessageState> = new Set([
    MessageState.Open,
    MessageState.Failed,
    MessageState.NotNeeded,
]);

export function MessageCounts({ counts }: Pick<Messages, 'counts'>) {
    const { t } = useTranslation('settings');
    const shown = counts.filter(({ state }) => SHOWN_STATES.has(state));
    return shown.length === 0 ? (
        <Text size="small">{t('status.noMessages')}</Text>
    ) : (
        <ul>
            {shown.map(({ channel, number, state }) => (
                <li key={`${channel}:${state}`}>
                    <Text size="small">
                        {t(`status.channels.${channel}`)},{' '}
                        {t(`status.states.${state}`)}: {number}
                    </Text>
                </li>
            ))}
        </ul>
    );
}

function About({ message }: { readonly message: ShopMessage }) {
    const { t } = useTranslation('settings');
    const { label, queuedAt, subject } = message;
    return (
        <Text size="small">
            {label}, {momentText(queuedAt)}
            {subject.type === ORDER && (
                <>
                    {' '}
                    <Link className="underline" to={`/orders/${subject.id}`}>
                        {t('status.openOrder')}
                    </Link>
                </>
            )}
        </Text>
    );
}

export function FailedMessages({
    isOwner,
    messages,
}: {
    readonly isOwner: boolean;
    readonly messages: readonly ShopMessage[];
}) {
    const keys = useRef(new Map<string, string>());
    const { isRunning, run } = useConfirmedAction();
    const { t } = useTranslation('settings');
    const client = useQueryClient();

    async function tryAgain({ id }: ShopMessage): Promise<void> {
        const key = keys.current.get(id) ?? crypto.randomUUID();
        keys.current.set(id, key);
        const tried = await run({
            address: `/admin/shop/messages/${id}/retry`,
            body: { key },
            title: t('status.tryAgain'),
        });
        if (tried.isDone) {
            keys.current.delete(id);
        }
        await client.invalidateQueries({ queryKey: STATUS_KEY });
    }

    return messages.length === 0 ? (
        <Text size="small">{t('status.noneFailed')}</Text>
    ) : (
        <ul className="flex flex-col gap-y-3">
            {messages.map((message) => (
                <li
                    className="flex items-center justify-between gap-x-4"
                    key={message.id}
                >
                    <div>
                        <About message={message} />
                        {message.error !== null && (
                            <Text className="text-ui-fg-subtle" size="small">
                                {message.error}
                            </Text>
                        )}
                    </div>
                    {isOwner && message.canTryAgain && (
                        <Button
                            isLoading={isRunning}
                            onClick={() => void tryAgain(message)}
                            size="small"
                            type="button"
                            variant="secondary"
                        >
                            {t('status.tryAgain')}
                        </Button>
                    )}
                </li>
            ))}
        </ul>
    );
}

export function Alerts({ alerts }: Pick<Messages, 'alerts'>) {
    const { t } = useTranslation('settings');
    return alerts.length === 0 ? (
        <Text size="small">{t('status.noAlerts')}</Text>
    ) : (
        <ul className="flex flex-col gap-y-2">
            {alerts.map((alert) => (
                <li key={alert.id}>
                    <About message={alert} />
                </li>
            ))}
        </ul>
    );
}
