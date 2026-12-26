import { Container, Heading, Text } from '@medusajs/ui';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';
import { useTranslation } from 'react-i18next';
import { Link, useParams } from 'react-router-dom';
import { z } from 'zod';

import { GROUP_PAGES } from '../../../../components/settings/groups/index.ts';
import { OwnerPage } from '../../../../components/settings/owner-page.tsx';

const Group = z.enum(SettingGroup);

export default function SettingGroupPage() {
    const params = useParams();
    const { t } = useTranslation('settings');
    const group = Group.safeParse(params.group).data;
    const Page = group === undefined ? undefined : GROUP_PAGES[group];
    if (group === undefined || Page === undefined) {
        return (
            <Container>
                <Text>{t('page.unknown')}</Text>
            </Container>
        );
    }
    return (
        <OwnerPage address={`/admin/shop/settings/${group}`} key={group}>
            <div className="flex flex-col gap-y-3">
                <Container className="flex flex-col gap-y-1">
                    <Text size="small">
                        <Link className="underline" to="/settings/winkel">
                            {t('page.back')}
                        </Link>
                    </Text>
                    <Heading>{t(`groups.${group}.title`)}</Heading>
                    <Text className="text-ui-fg-subtle" size="small">
                        {t(`groups.${group}.explanation`)}
                    </Text>
                </Container>
                <Page />
            </div>
        </OwnerPage>
    );
}
