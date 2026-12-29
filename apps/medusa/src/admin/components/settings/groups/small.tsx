import { Text } from '@medusajs/ui';
import { momentText } from '@minomarkt/shared/format';
import { RunningSettings } from '@minomarkt/shared/settings/running';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';

import {
    ChoiceField,
    NumberField,
    SwitchField,
    TextField,
} from '~/admin/components/fields';
import { ContentRow } from '~/admin/components/settings/content-row';
import { KeyField } from '~/admin/components/settings/key-field';
import { Notice, useSettingValue } from '~/admin/components/settings/notice';
import {
    lastChangeOf,
    readVersions,
    type SettingVersion,
} from '~/admin/components/settings/read-settings';
import { useSettingsPlace } from '~/admin/components/settings/settings-context';
import { Block, SettingsForm } from '~/admin/components/settings/settings-form';

import { PickupDays } from './pickup-days';

const MINUTES_STEP = 5;

export function ReviewsGroup() {
    return (
        <SettingsForm group={SettingGroup.Reviews}>
            <Block name="reviews.requests">
                <TextField name="googleUrl" type="url" />
                <TextField name="shopGoogleUrl" type="url" />
                <NumberField name="delayHours" />
                <NumberField name="pauseDays" />
            </Block>
        </SettingsForm>
    );
}

export function SearchGroup() {
    return (
        <SettingsForm group={SettingGroup.Search}>
            <Block name="search.algolia">
                <Notice name="ownSearch" />
                <Notice name="rebuild" />
                <SwitchField name="enabled" />
                <TextField name="appId" />
                <TextField name="searchKey" />
                <KeyField name="writeKey" />
            </Block>
        </SettingsForm>
    );
}

export function PickupGroup() {
    return (
        <>
            <SettingsForm group={SettingGroup.Pickup}>
                <Block name="pickup.times">
                    <NumberField name="slotMinutes" step={MINUTES_STEP} />
                    <NumberField name="ordersPerSlot" />
                    <NumberField name="leadMinutes" />
                    <NumberField name="holdMinutes" />
                    <NumberField name="daysAhead" />
                </Block>
            </SettingsForm>
            <PickupDays />
        </>
    );
}

function OfferBlock() {
    const {
        facts: { welcomeCoupons },
    } = useSettingsPlace();
    const chosen = useSettingValue('promotionId');
    const isGone =
        chosen !== null && welcomeCoupons.every(({ id }) => id !== chosen);
    return (
        <Block name="welcome.offer">
            <Notice isWarning name="gone" when={isGone} />
            <SwitchField name="enabled" />
            <ChoiceField
                choices={welcomeCoupons.map(({ code, id }) => ({
                    label: code,
                    value: id,
                }))}
                isNullable
                name="promotionId"
            />
            <ContentRow name="welcome" />
        </Block>
    );
}

export function WelcomeGroup() {
    return (
        <SettingsForm group={SettingGroup.Welcome}>
            <OfferBlock />
        </SettingsForm>
    );
}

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
