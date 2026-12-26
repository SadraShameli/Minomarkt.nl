import {
    Badge,
    Button,
    Container,
    Heading,
    Input,
    Label,
    Text,
} from '@medusajs/ui';
import { OrderingSettings } from '@minomarkt/shared/settings/ordering';
import { LONGEST_SHORT_REASON } from '@minomarkt/shared/shapes/basics';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { fromLocal } from '../../lib/local-moment.ts';
import { momentText } from '../../lib/moment-text.ts';
import { useConfirmedAction } from '../access/use-confirmed-action.tsx';
import {
    readSettings,
    readVersions,
    type SettingVersion,
    settingsKey,
} from './read-settings.ts';

const STATE_KEY = ['shop', 'ordering-state'] as const;
const { shape } = OrderingSettings;

function isOn({ content }: Pick<SettingVersion, 'content'>): boolean {
    return shape.enabled.parse(content.enabled);
}

export function lastSwitchOf(
    versions: readonly SettingVersion[],
): SettingVersion | null {
    const [newest] = versions;
    if (!newest) {
        return null;
    }
    const other = versions.findIndex(
        (version) => isOn(version) !== isOn(newest),
    );
    const first = other === -1 ? null : versions[other - 1];
    return first ?? (isOn(newest) ? null : (versions.at(-1) ?? null));
}

async function readState() {
    const [settings, versions] = await Promise.all([
        readSettings(SettingGroup.Ordering),
        readVersions(SettingGroup.Ordering),
    ]);
    return {
        isOrderingOn: isOn(settings),
        lastSwitch: lastSwitchOf(versions),
        reopensAt: shape.reopensAt.parse(settings.content.reopensAt),
    };
}

export function useOrderingState() {
    return useQuery({ queryFn: readState, queryKey: STATE_KEY });
}

export function OrderingState() {
    const { t } = useTranslation('settings');
    const { data } = useOrderingState();
    if (data === undefined) {
        return null;
    }
    const { isOrderingOn, lastSwitch, reopensAt } = data;
    return (
        <div className="flex flex-col gap-y-1">
            <Badge
                className="self-start"
                color={isOrderingOn ? 'green' : 'orange'}
            >
                {t(isOrderingOn ? 'ordering.on' : 'ordering.off')}
            </Badge>
            {lastSwitch !== null && (
                <Text size="small">
                    {t('ordering.since', {
                        person: lastSwitch.person?.name ?? t('versions.shop'),
                        time: momentText(lastSwitch.time),
                    })}
                </Text>
            )}
            {!isOrderingOn && reopensAt !== null && (
                <Text size="small">
                    {t('ordering.reopens', { time: momentText(reopensAt) })}
                </Text>
            )}
        </div>
    );
}

export function OrderingSwitch() {
    const id = useId();
    const [reason, setReason] = useState('');
    const [reopensAt, setReopensAt] = useState('');
    const { t } = useTranslation('settings');
    const { data } = useOrderingState();
    const { isRunning, run } = useConfirmedAction();
    const client = useQueryClient();

    async function turn(on: boolean): Promise<void> {
        const turned = await run({
            address: '/admin/shop/ordering',
            body: on
                ? { on }
                : { on, reason, reopensAt: fromLocal(reopensAt) },
            title: t(on ? 'ordering.start' : 'ordering.stop'),
        });
        if (!('isCancelled' in turned)) {
            await Promise.all([
                client.invalidateQueries({ queryKey: STATE_KEY }),
                client.invalidateQueries({
                    queryKey: settingsKey(SettingGroup.Ordering),
                }),
            ]);
        }
    }

    return (
        <Container className="flex flex-col gap-y-4">
            <Heading level="h2">{t('ordering.title')}</Heading>
            <OrderingState />
            {data?.isOrderingOn === true && (
                <>
                    <div className="flex flex-col gap-y-2">
                        <Label htmlFor={`${id}-reason`} size="small">
                            {t('ordering.reason')}
                        </Label>
                        <Input
                            id={`${id}-reason`}
                            maxLength={LONGEST_SHORT_REASON}
                            onChange={({ target }) => setReason(target.value)}
                            value={reason}
                        />
                    </div>
                    <div className="flex flex-col gap-y-2">
                        <Label htmlFor={`${id}-reopens`} size="small">
                            {t('ordering.reopensAt')}
                        </Label>
                        <Input
                            id={`${id}-reopens`}
                            onChange={({ target }) =>
                                setReopensAt(target.value)
                            }
                            type="datetime-local"
                            value={reopensAt}
                        />
                    </div>
                </>
            )}
            {data !== undefined && (
                <Button
                    className="self-start"
                    isLoading={isRunning}
                    onClick={() => void turn(!data.isOrderingOn)}
                    variant={data.isOrderingOn ? 'secondary' : 'primary'}
                >
                    {t(data.isOrderingOn ? 'ordering.stop' : 'ordering.start')}
                </Button>
            )}
        </Container>
    );
}
