import { Button, Drawer, Heading, Text } from '@medusajs/ui';
import type { SettingGroup } from '@minomarkt/shared/values/staff-actions';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { momentText } from '~/admin/lib/moment-text';

import { useConfirmedAction } from '../access/use-confirmed-action.tsx';
import {
    addressOf,
    type LoadedSettings,
    readVersions,
    type SettingVersion,
} from './read-settings.ts';
import { textKeyOf } from './settings-context.ts';

type Translate = ReturnType<typeof useTranslation<'settings'>>['t'];

type Leaf = readonly [path: string, value: unknown];

interface Difference {
    readonly before: unknown;
    readonly now: unknown;
    readonly path: string;
}

function leavesOf(value: unknown, path = ''): Leaf[] {
    if (typeof value !== 'object' || value === null) {
        return [[path, value]];
    }
    return Object.entries(value).flatMap(([name, part]) =>
        leavesOf(part, path === '' ? name : `${path}.${name}`),
    );
}

export function differencesOf(
    earlier: Readonly<Record<string, unknown>>,
    now: Readonly<Record<string, unknown>>,
): Difference[] {
    const stored = Object.fromEntries(
        Object.entries(now).filter(([field]) => Object.hasOwn(earlier, field)),
    );
    const before = new Map(leavesOf(earlier));
    const after = new Map(leavesOf(stored));
    return [...new Set([...before.keys(), ...after.keys()])]
        .map((path) => ({
            before: before.get(path),
            now: after.get(path),
            path,
        }))
        .filter((one) => one.now !== one.before);
}

function wordsOf(value: unknown, textKey: string, t: Translate): string {
    if (typeof value === 'boolean') {
        return t(value ? 'versions.on' : 'versions.off');
    }
    if (value === null || value === undefined || value === '') {
        return t('versions.empty');
    }
    const text = typeof value === 'string' ? value : JSON.stringify(value);
    return t(`${textKey}.choices.${text}`, { defaultValue: text });
}

interface VersionsProps {
    readonly current: LoadedSettings;
    readonly group: SettingGroup;
    readonly onRestored: () => Promise<unknown>;
}

function VersionDetails({
    current,
    group,
    version,
}: Pick<VersionsProps, 'current' | 'group'> & {
    readonly version: SettingVersion;
}) {
    const { t } = useTranslation('settings');
    const differences = differencesOf(version.content, current.content);
    return differences.length === 0 ? (
        <Text size="small">{t('versions.same')}</Text>
    ) : (
        <dl className="flex flex-col gap-y-2">
            {differences.map(({ before, now, path }) => {
                const textKey = textKeyOf(group, path);
                return (
                    <div key={path}>
                        <Text asChild size="small" weight="plus">
                            <dt>
                                {t(`${textKey}.label`, { defaultValue: path })}
                            </dt>
                        </Text>
                        <Text asChild size="small">
                            <dd>
                                {t('versions.thenAndNow', {
                                    before: wordsOf(before, textKey, t),
                                    now: wordsOf(now, textKey, t),
                                })}
                            </dd>
                        </Text>
                    </div>
                );
            })}
        </dl>
    );
}

function VersionList({ current, group, onRestored }: VersionsProps) {
    const [openId, setOpenId] = useState<string | null>(null);
    const { isRunning, run } = useConfirmedAction();
    const { t } = useTranslation('settings');
    const { data, isError } = useQuery({
        gcTime: 0,
        queryFn: () => readVersions(group),
        queryKey: ['shop', 'setting-versions', group],
    });

    async function restore({ id }: SettingVersion): Promise<void> {
        const restored = await run({
            address: `${addressOf(group)}/versions/${id}/restore`,
            body: { version: current.version },
            confirmText: t('versions.restore'),
            title: t('form.sure'),
        });
        if (restored.isDone) {
            await onRestored();
        }
    }

    if (data === undefined) {
        return <Text>{t(isError ? 'form.failed' : 'form.wait')}</Text>;
    }
    return data.length === 0 ? (
        <Text>{t('versions.none')}</Text>
    ) : (
        <ul className="flex flex-col gap-y-6">
            {data.map((version) => (
                <li className="flex flex-col gap-y-2" key={version.id}>
                    <Heading level="h3">{momentText(version.time)}</Heading>
                    <Text size="small">
                        {version.person?.name ?? t('versions.shop')}
                    </Text>
                    {openId === version.id && (
                        <VersionDetails
                            current={current}
                            group={group}
                            version={version}
                        />
                    )}
                    <div className="flex gap-x-2">
                        <Button
                            aria-expanded={openId === version.id}
                            onClick={() =>
                                setOpenId(
                                    openId === version.id ? null : version.id,
                                )
                            }
                            size="small"
                            type="button"
                            variant="transparent"
                        >
                            {t('versions.see')}
                        </Button>
                        {version.id !== current.version && (
                            <Button
                                isLoading={isRunning}
                                onClick={() => void restore(version)}
                                size="small"
                                type="button"
                                variant="secondary"
                            >
                                {t('versions.restore')}
                            </Button>
                        )}
                    </div>
                </li>
            ))}
        </ul>
    );
}

export function Versions(props: VersionsProps) {
    const { t } = useTranslation('settings');
    return (
        <Drawer>
            <Drawer.Trigger asChild>
                <Button type="button" variant="secondary">
                    {t('versions.title')}
                </Button>
            </Drawer.Trigger>
            <Drawer.Content>
                <Drawer.Header>
                    <Drawer.Title>{t('versions.title')}</Drawer.Title>
                    <Drawer.Description>
                        {t('versions.explanation')}
                    </Drawer.Description>
                </Drawer.Header>
                <Drawer.Body className="overflow-y-auto">
                    <VersionList {...props} />
                </Drawer.Body>
            </Drawer.Content>
        </Drawer>
    );
}
