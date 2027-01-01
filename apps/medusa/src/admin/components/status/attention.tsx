import { CheckCircle, ExclamationCircle } from '@medusajs/icons';
import { Container, Heading, Text } from '@medusajs/ui';
import { SERVICE_NAMES } from '@minomarkt/emails/lib/names';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';

import type { Attention as Concern } from './read-status';

const SETTINGS = '/settings/winkel';

const GROUP_OF_SERVICE = {
    algolia: 'search',
    bird: 'keys',
    brevo: 'newsletter',
    google: 'google',
    lettermint: 'keys',
    mollie: 'keys',
    postcode: 'keys',
} as const;

type Service = keyof typeof GROUP_OF_SERVICE;

function isService(subject: string | null): subject is Service {
    return subject !== null && Object.hasOwn(GROUP_OF_SERVICE, subject);
}

export function placeOf({ concern, subject }: Concern): string | null {
    switch (concern) {
        case 'jobs_stopped': {
            return `${SETTINGS}/running`;
        }
        case 'company_name_missing':
        case 'vat_missing': {
            return `${SETTINGS}/company`;
        }
        case 'google_permission': {
            return `${SETTINGS}/google`;
        }
        case 'bot_disconnected': {
            return `${SETTINGS}/telegram`;
        }
        case 'printer_silent':
        case 'prints_uncertain': {
            return '/bonnen';
        }
        case 'key_missing':
        case 'key_refused':
        case 'key_unreadable': {
            return isService(subject)
                ? `${SETTINGS}/${GROUP_OF_SERVICE[subject]}`
                : SETTINGS;
        }
        case 'job_failed':
        case 'job_late':
        case 'messages_failed':
        case 'quota_used': {
            return null;
        }
    }
}

function useNameOf() {
    const { t } = useTranslation('settings');
    const { t: tGoogle } = useTranslation('google');
    return ({ concern, subject }: Concern): string => {
        if (subject === null) {
            return '';
        }
        switch (concern) {
            case 'job_failed':
            case 'job_late': {
                return t(`status.jobNames.${subject}`, {
                    defaultValue: subject,
                });
            }
            case 'google_permission': {
                return tGoogle(`permissions.${subject}.name`);
            }
            case 'bot_disconnected':
            case 'company_name_missing':
            case 'jobs_stopped':
            case 'key_missing':
            case 'key_refused':
            case 'key_unreadable':
            case 'messages_failed':
            case 'printer_silent':
            case 'prints_uncertain':
            case 'quota_used':
            case 'vat_missing': {
                return isService(subject) ? SERVICE_NAMES[subject] : subject;
            }
        }
    };
}

export function Attention({
    concerns,
}: {
    readonly concerns: readonly Concern[];
}) {
    const nameOf = useNameOf();
    const { t } = useTranslation('settings');
    if (concerns.length === 0) {
        return (
            <Container className="flex items-center gap-x-2">
                <CheckCircle />
                <Text>{t('status.good')}</Text>
            </Container>
        );
    }
    return (
        <Container className="flex flex-col gap-y-4">
            <Heading level="h2">{t('status.blocks.attention')}</Heading>
            <ul className="flex flex-col gap-y-3">
                {concerns.map((one) => {
                    const place = placeOf(one);
                    return (
                        <li
                            className="flex items-start gap-x-2"
                            key={`${one.concern}:${one.subject}`}
                        >
                            <ExclamationCircle className="mt-0.5 shrink-0" />
                            <div>
                                <Text size="small" weight="plus">
                                    {t(`status.concerns.${one.concern}.title`, {
                                        name: nameOf(one),
                                    })}
                                </Text>
                                <Text size="small">
                                    {t(`status.concerns.${one.concern}.todo`)}
                                </Text>
                                {place !== null && (
                                    <Text size="small">
                                        <Link className="underline" to={place}>
                                            {t('status.go')}
                                        </Link>
                                    </Text>
                                )}
                            </div>
                        </li>
                    );
                })}
            </ul>
        </Container>
    );
}
