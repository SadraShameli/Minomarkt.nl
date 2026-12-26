import {
    Button,
    Container,
    Copy,
    Heading,
    InlineTip,
    StatusBadge,
    Text,
    toast,
} from '@medusajs/ui';
import { GooglePermission } from '@minomarkt/shared/settings/google';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router-dom';
import { z } from 'zod';

import {
    CONNECTION_PARAMETER,
    ConnectionOutcome,
    GoogleConnectionState,
    PermissionState,
} from '../../../lib/google/permissions.ts';
import { askShop } from '../access/ask-shop.ts';

const CONNECT = '/admin/shop/google/connect';
const CONNECTION_KEY = ['shop', 'google', 'connection'] as const;
const PERMISSIONS = Object.values(GooglePermission);

const Start = z.object({ address: z.url({ protocol: /^https?$/ }) });

async function readConnection(): Promise<GoogleConnectionState> {
    const asked = await askShop(CONNECT);
    if (!asked.isDone) {
        throw new Error('The connection with Google cannot be read');
    }
    return GoogleConnectionState.parse(asked.answer);
}

function hasState(
    { permissions }: GoogleConnectionState,
    state: PermissionState,
): boolean {
    return PERMISSIONS.some((name) => permissions[name] === state);
}

function Help({
    connection,
}: {
    readonly connection: GoogleConnectionState;
}) {
    const { t } = useTranslation('google');
    const missing = PERMISSIONS.filter(
        (name) => connection.permissions[name] === PermissionState.Missing,
    );
    const names = missing
        .map((name) => t(`permissions.${name}.name`))
        .join(', ');

    function textOf(): string | null {
        if (!connection.hasClient) {
            return t('help.noClient');
        }
        if (hasState(connection, PermissionState.Never)) {
            return t('help.never');
        }
        if (hasState(connection, PermissionState.Ended)) {
            return t('help.ended');
        }
        return missing.length === 0 ? null : t('help.missing', { names });
    }

    const text = textOf();
    return text === null ? null : (
        <Text className="text-ui-fg-subtle" size="small">
            {text}
        </Text>
    );
}

function Outcome() {
    const [parameters] = useSearchParams();
    const { t } = useTranslation('google');
    const outcome = z
        .enum(ConnectionOutcome)
        .safeParse(parameters.get(CONNECTION_PARAMETER));
    return outcome.success ? (
        <InlineTip
            label="Google"
            role="status"
            variant={
                outcome.data === ConnectionOutcome.Connected
                    ? 'success'
                    : 'warning'
            }
        >
            {t(`outcomes.${outcome.data}`)}
        </InlineTip>
    ) : null;
}

function PermissionRow({
    name,
    state,
}: {
    readonly name: GooglePermission;
    readonly state: PermissionState;
}) {
    const { t } = useTranslation('google');
    return (
        <li className="flex items-center justify-between gap-x-4 px-6 py-4">
            <div>
                <Text leading="compact" size="small" weight="plus">
                    {t(`permissions.${name}.name`)}
                </Text>
                <Text className="text-ui-fg-subtle" size="small">
                    {t(`permissions.${name}.use`)}
                </Text>
            </div>
            <StatusBadge
                className="shrink-0"
                color={state === PermissionState.Works ? 'green' : 'orange'}
            >
                {t(`states.${state}`)}
            </StatusBadge>
        </li>
    );
}

function ConnectButton({
    connection,
}: {
    readonly connection: GoogleConnectionState;
}) {
    const [isOpening, setIsOpening] = useState(false);
    const { t } = useTranslation('google');

    async function connect(): Promise<void> {
        setIsOpening(true);
        try {
            const asked = await askShop(CONNECT, { method: 'POST' });
            if (asked.isDone) {
                window.location.assign(Start.parse(asked.answer).address);
                return;
            }
            toast.warning(t('connection.notStarted'));
        } catch {
            toast.warning(t('connection.notStarted'));
        }
        setIsOpening(false);
    }

    return (
        <Button
            disabled={!connection.hasClient}
            isLoading={isOpening}
            onClick={() => void connect()}
            type="button"
        >
            {hasState(connection, PermissionState.Never)
                ? t('connection.connect')
                : t('connection.again')}
        </Button>
    );
}

export function GoogleConnection() {
    const { t } = useTranslation('google');
    const { data: connection, isError } = useQuery({
        queryFn: readConnection,
        queryKey: CONNECTION_KEY,
    });
    if (isError) {
        return (
            <Container>
                <Text role="status">{t('connection.failed')}</Text>
            </Container>
        );
    }
    if (!connection) {
        return null;
    }
    return (
        <Container className="divide-y p-0">
            <div className="flex flex-col gap-y-4 px-6 py-4">
                <div className="flex items-center justify-between gap-x-4">
                    <Heading level="h2">{t('connection.title')}</Heading>
                    <ConnectButton connection={connection} />
                </div>
                <Outcome />
                <Help connection={connection} />
            </div>
            <ul className="divide-y">
                {PERMISSIONS.map((name) => (
                    <PermissionRow
                        key={name}
                        name={name}
                        state={connection.permissions[name]}
                    />
                ))}
            </ul>
            <div className="flex flex-col gap-y-1 px-6 py-4">
                <Text leading="compact" size="small" weight="plus">
                    {t('connection.returnAddress')}
                </Text>
                <div className="flex items-center gap-x-2">
                    <Text className="break-all" size="small">
                        {connection.returnAddress}
                    </Text>
                    <Copy
                        aria-label={t('connection.copy')}
                        content={connection.returnAddress}
                    />
                </div>
                <Text className="text-ui-fg-subtle" size="small">
                    {t('connection.returnAddressUse')}
                </Text>
            </div>
        </Container>
    );
}
