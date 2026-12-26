import {
    Alert,
    Button,
    Container,
    Heading,
    StatusBadge,
    Text,
} from '@medusajs/ui';
import { useTranslation } from 'react-i18next';

import type {
    PrintBoard,
    PrintStationView,
} from '../../../workflows/printing/read/board-shape.ts';
import { OwnerOnly } from '../../components/access/owner-only.tsx';
import { useConfirmedAction } from '../../components/access/use-confirmed-action.tsx';
import { PRINT_ADDRESSES } from '../../lib/printing/api.ts';
import { isOnline } from '../../lib/printing/show-jobs.ts';
import { PairDrawer } from './pair-drawer.tsx';
import { PrintSettings } from './print-settings.tsx';

interface StationsProps {
    readonly board: PrintBoard;
    readonly now: Date;
    readonly onChanged: () => Promise<unknown>;
}

function Station({
    now,
    onChanged,
    station,
}: Pick<StationsProps, 'now' | 'onChanged'> & {
    readonly station: PrintStationView;
}) {
    const { t } = useTranslation('printing');
    const { isRunning, run } = useConfirmedAction();
    const isThere = isOnline(station.lastSeenAt, now);

    async function revoke(): Promise<void> {
        const outcome = await run({
            address: PRINT_ADDRESSES.revoke(station.id),
            confirmText: t('pair.revoke'),
            title: `${t('pair.revoke')}: ${station.name}`,
        });
        if (outcome.isDone) {
            await onChanged();
        }
    }

    return (
        <li className="flex flex-wrap items-center justify-between gap-4 px-6 py-4">
            <div className="flex flex-col gap-y-1">
                <div className="flex flex-wrap items-center gap-2">
                    <Text size="small" weight="plus">
                        {station.name}
                    </Text>
                    <StatusBadge color={isThere ? 'green' : 'orange'}>
                        {t(isThere ? 'stations.online' : 'stations.offline')}
                    </StatusBadge>
                    <Text size="small">{t(`papers.${station.paper}`)}</Text>
                </div>
                {station.message !== '' && (
                    <Text className="text-ui-tag-orange-text" size="small">
                        {station.message}
                    </Text>
                )}
            </div>
            <OwnerOnly>
                <Button
                    isLoading={isRunning}
                    onClick={() => void revoke()}
                    size="small"
                    variant="secondary"
                >
                    {t('pair.revoke')}
                </Button>
            </OwnerOnly>
        </li>
    );
}

export function Stations({ board, now, onChanged }: StationsProps) {
    const { t } = useTranslation('printing');
    return (
        <>
            {!board.hasVatNumber && (
                <Alert variant="warning">{t('settings.noVatNumber')}</Alert>
            )}
            <Container className="divide-y p-0">
                <div className="flex items-center justify-between gap-4 px-6 py-4">
                    <Heading level="h2">{t('stations.title')}</Heading>
                    <OwnerOnly>
                        <PairDrawer onPaired={onChanged} />
                    </OwnerOnly>
                </div>
                {board.stations.length === 0 ? (
                    <Text className="px-6 py-4" size="small">
                        {t('stations.noStation')}
                    </Text>
                ) : (
                    <ul className="divide-y">
                        {board.stations.map((station) => (
                            <Station
                                key={station.id}
                                now={now}
                                onChanged={onChanged}
                                station={station}
                            />
                        ))}
                    </ul>
                )}
            </Container>
            <OwnerOnly>
                <PrintSettings stations={board.stations} />
            </OwnerOnly>
        </>
    );
}
