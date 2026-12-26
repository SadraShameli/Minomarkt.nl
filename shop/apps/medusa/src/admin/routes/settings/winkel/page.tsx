import { defineRouteConfig } from '@medusajs/admin-sdk';
import { Container, Heading, Text } from '@medusajs/ui';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';

import { ContentRow } from '../../../components/settings/content-row.tsx';
import { GROUP_PAGES } from '../../../components/settings/groups/index.ts';
import { OrderingState } from '../../../components/settings/ordering-switch.tsx';
import { OwnerPage } from '../../../components/settings/owner-page.tsx';
import { SystemActions } from '../../../components/settings/system-actions.tsx';

const PRINTING_PAGE = '/bonnen';

function addressOfGroup(group: SettingGroup): string | null {
    if (group === SettingGroup.Printing) {
        return PRINTING_PAGE;
    }
    return GROUP_PAGES[group] === undefined ? null : `/settings/winkel/${group}`;
}

function GroupList() {
    const { t } = useTranslation('settings');
    return (
        <Container className="flex flex-col gap-y-6">
            <Heading>{t('page.title')}</Heading>
            <OrderingState />
            <ul className="flex flex-col gap-y-4">
                {Object.values(SettingGroup).map((group) => {
                    const address = addressOfGroup(group);
                    return address === null ? null : (
                        <li key={group}>
                            <Text size="small" weight="plus">
                                <Link className="underline" to={address}>
                                    {t(`groups.${group}.title`)}
                                </Link>
                            </Text>
                            <Text className="text-ui-fg-subtle" size="small">
                                {t(`groups.${group}.explanation`)}
                            </Text>
                        </li>
                    );
                })}
                <li>
                    <ContentRow name="pages" />
                </li>
            </ul>
        </Container>
    );
}

export default function ShopSettingsPage() {
    return (
        <OwnerPage address={`/admin/shop/settings/${SettingGroup.Company}`}>
            <GroupList />
            <SystemActions />
        </OwnerPage>
    );
}

export const config = defineRouteConfig({
    label: 'page.menu',
    rank: 1,
    translationNs: 'settings',
});
