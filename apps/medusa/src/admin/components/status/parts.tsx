import { Container, Heading, StatusBadge, Text } from '@medusajs/ui';
import { momentText } from '@minomarkt/emails/lib/dutch';
import { SERVICE_NAMES } from '@minomarkt/emails/lib/names';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

import type {
    Connections as ConnectionsStatus,
    Printer,
    ServiceStatus,
    Telegram as TelegramStatus,
} from './read-status.ts';

const COLORS = {
    good: 'green',
    missing: 'orange',
    off: 'grey',
    refused: 'orange',
    unknown: 'orange',
    unreadable: 'orange',
} as const satisfies Readonly<Record<ServiceState, string>>;

type Part<Content> =
    | { readonly content: Content; readonly isRead: true }
    | { readonly isRead: false };

interface BlockProps<Content> {
    readonly children: (content: Content) => ReactNode;
    readonly name: string;
    readonly part: Part<Content>;
}

export function Block<Content>({ children, name, part }: BlockProps<Content>) {
    const { t } = useTranslation('settings');
    return (
        <Container className="flex flex-col gap-y-4">
            <Heading level="h2">{t(`status.blocks.${name}`)}</Heading>
            {part.isRead ? (
                children(part.content)
            ) : (
                <Text>{t('status.unread')}</Text>
            )}
        </Container>
    );
}

export function useMomentText(): (moment: string | null) => string {
    const { t } = useTranslation('settings');
    return (moment) =>
        moment === null ? t('staff.never') : momentText(moment);
}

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

export function BotState({
    bot: {
        connection,
        id,
        lastError,
        lastErrorAt,
        lastUpdateAt,
        name,
        waiting,
    },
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

type ServiceState =
    'good' | 'missing' | 'off' | 'refused' | 'unknown' | 'unreadable';

export function stateOf({ answer, isOn, key }: ServiceStatus): ServiceState {
    if (!isOn) {
        return 'off';
    }
    if (key !== 'set') {
        return key;
    }
    return answer === 'refused' || answer === 'unknown' ? answer : 'good';
}

function Service({ service }: { readonly service: ServiceStatus }) {
    const { t } = useTranslation('settings');
    const momentText = useMomentText();
    const state = stateOf(service);
    const { isTest, lastError, lastGoodAt, waiting } = service;
    return (
        <li className="flex flex-col items-start gap-y-1">
            <Text size="small" weight="plus">
                {service.service === 'sentry'
                    ? 'Sentry (foutmeldingen)'
                    : SERVICE_NAMES[service.service]}
            </Text>
            <StatusBadge color={COLORS[state]}>
                {t(`status.services.${state}`)}
            </StatusBadge>
            {isTest && <Text size="small">{t('status.testKey')}</Text>}
            {lastGoodAt !== null && (
                <Text size="small">
                    {t('status.lastSent', { time: momentText(lastGoodAt) })}
                </Text>
            )}
            {waiting > 0 && (
                <Text size="small">{t('status.waiting', { waiting })}</Text>
            )}
            {lastError !== null && (
                <Text size="small">
                    {t('notices.telegram.lastError', { error: lastError })}
                </Text>
            )}
        </li>
    );
}

export function Connections({ google, services }: ConnectionsStatus) {
    const { t } = useTranslation('google');
    return (
        <div className="flex flex-col gap-y-6">
            <ul className="grid gap-4 md:grid-cols-2">
                {services.map((service) => (
                    <Service key={service.service} service={service} />
                ))}
            </ul>
            <ul>
                {Object.entries(google.permissions).map(([name, state]) => (
                    <li key={name}>
                        <Text size="small">
                            {t(`permissions.${name}.name`)}:{' '}
                            {t(`states.${state}`)}
                        </Text>
                    </li>
                ))}
            </ul>
        </div>
    );
}
