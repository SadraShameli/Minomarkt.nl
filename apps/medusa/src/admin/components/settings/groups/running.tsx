import { Text } from '@medusajs/ui';
import { momentText } from '@minomarkt/emails/lib/dutch';
import { RunningSettings } from '@minomarkt/shared/settings/running';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';

import { SwitchField } from '~/admin/components/fields';

import { lastChangeOf } from '../last-change.ts';
import { Notice, useSettingValue } from '../notice.tsx';
import { readVersions, type SettingVersion } from '../read-settings.ts';
import { Block, SettingsForm } from '../settings-form.tsx';

function isStopped({ content }: SettingVersion): boolean {
    return RunningSettings.shape.jobsStopped.parse(content.jobsStopped);
}

function StoppedSince() {
    const { t } = useTranslation('settings');
    const { data = [] } = useQuery({
        gcTime: 0,
        queryFn: () => readVersions(SettingGroup.Running),
        queryKey: ['shop', 'jobs-stopped'],
    });
    const change = lastChangeOf(data, isStopped);
    return change !== null && isStopped(change) ? (
        <Text size="small">
            {t('notices.running.since', {
                person: change.person?.name ?? t('words.shop'),
                time: momentText(change.time),
            })}
        </Text>
    ) : null;
}

function JobsBlock() {
    const wantsStop = useSettingValue('jobsStopped') === true;
    return (
        <Block name="running.jobs">
            <Notice isWarning name="stopped" when={wantsStop} />
            <StoppedSince />
            <SwitchField name="jobsStopped" />
        </Block>
    );
}

export function RunningGroup() {
    return (
        <SettingsForm group={SettingGroup.Running}>
            <JobsBlock />
        </SettingsForm>
    );
}
