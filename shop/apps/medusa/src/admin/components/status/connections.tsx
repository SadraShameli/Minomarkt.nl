import { StatusBadge, Text } from '@medusajs/ui';
import { SERVICE_NAMES } from '@minomarkt/emails/lib/names';
import { useTranslation } from 'react-i18next';

import { useMomentText } from './block.tsx';
import type {
    Backup,
    Connections as ConnectionsStatus,
    ServiceStatus,
} from './read-status.ts';

type ServiceState =
    | 'good'
    | 'missing'
    | 'off'
    | 'refused'
    | 'unknown'
    | 'unreadable';

export function stateOf({ answer, isOn, key }: ServiceStatus): ServiceState {
    if (!isOn) {
        return 'off';
    }
    if (key !== 'set') {
        return key;
    }
    return answer === 'refused' || answer === 'unknown' ? answer : 'good';
}

const COLORS = {
    good: 'green',
    missing: 'orange',
    off: 'grey',
    refused: 'orange',
    unknown: 'orange',
    unreadable: 'orange',
} as const satisfies Readonly<Record<ServiceState, string>>;

function Service({ service }: { readonly service: ServiceStatus }) {
    const { t } = useTranslation('settings');
    const momentText = useMomentText();
    const state = stateOf(service);
    const { isTest, lastError, lastGoodAt, waiting } = service;
    return (
        <li className="flex flex-col items-start gap-y-1">
            <Text size="small" weight="plus">
                {SERVICE_NAMES[service.service]}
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

export function Copies({ backup }: { readonly backup: Backup | null }) {
    const { t } = useTranslation('settings');
    const momentText = useMomentText();
    if (backup === null) {
        return <Text size="small">{t('status.noCopies')}</Text>;
    }
    const parts = {
        changes: backup.changes,
        copy: backup.copies?.copy,
        photos: backup.copies?.photos,
        restore_test: backup.copies?.restoreTest,
    };
    return (
        <ul>
            {Object.entries(parts).map(([name, part]) =>
                part === undefined ? null : (
                    <li key={name}>
                        <Text size="small">
                            {t(`status.copies.${name}`)}:{' '}
                            {t(part.good ? 'status.copyGood' : 'status.copyLate', {
                                time: momentText(part.lastGoodAt),
                            })}
                        </Text>
                    </li>
                ),
            )}
        </ul>
    );
}
