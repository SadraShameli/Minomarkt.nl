import { defineRouteConfig } from '@medusajs/admin-sdk';
import { ListCheckbox } from '@medusajs/icons';
import { Button, Container, Heading, Table, Text } from '@medusajs/ui';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';

import {
    CHOICE_GROUPS,
    CHOICES_PAGE,
    NEW_GROUP,
    useChoiceGroups,
} from '~/admin/components/catalogue/choice-group-client';
import { NotRead } from '~/admin/components/not-read';
import { OwnerPage } from '~/admin/components/settings/owner-page';
import type { ListedGroup } from '~/workflows/catalogue/read/read-choice-groups';

const COLUMNS = ['staffName', 'title', 'choices', 'dishes'] as const;

function GroupTable({ groups }: { readonly groups: readonly ListedGroup[] }) {
    const { t } = useTranslation('catalogue');
    return (
        <div className="overflow-x-auto">
            <Table>
                <Table.Header>
                    <Table.Row>
                        {COLUMNS.map((column) => (
                            <Table.HeaderCell key={column}>
                                {t(`groups.columns.${column}`)}
                            </Table.HeaderCell>
                        ))}
                    </Table.Row>
                </Table.Header>
                <Table.Body>
                    {groups.map(
                        ({ dishCount, id, labels, staffName, title }) => (
                            <Table.Row key={id}>
                                <Table.Cell>
                                    <Link
                                        className="text-ui-fg-interactive"
                                        to={`${CHOICES_PAGE}/${encodeURIComponent(id)}`}
                                    >
                                        {staffName}
                                    </Link>
                                </Table.Cell>
                                <Table.Cell>{title}</Table.Cell>
                                <Table.Cell className="whitespace-normal">
                                    {labels.join(', ')}
                                </Table.Cell>
                                <Table.Cell>{dishCount}</Table.Cell>
                            </Table.Row>
                        ),
                    )}
                </Table.Body>
            </Table>
        </div>
    );
}

function Groups() {
    const { t } = useTranslation('catalogue');
    const query = useChoiceGroups();
    const { data } = query;
    return (
        <Container className="divide-y p-0">
            <div className="flex flex-wrap items-center justify-between gap-2 px-6 py-4">
                <Heading>{t('groups.title')}</Heading>
                <Button asChild size="small" variant="secondary">
                    <Link to={`${CHOICES_PAGE}/${NEW_GROUP}`}>
                        {t('groups.add')}
                    </Link>
                </Button>
            </div>
            {data === undefined && (
                <NotRead className="px-6 py-4" query={query} />
            )}
            {data?.length === 0 && (
                <Text className="px-6 py-4" size="small">
                    {t('groups.none')}
                </Text>
            )}
            {data !== undefined && data.length > 0 && (
                <GroupTable groups={data} />
            )}
        </Container>
    );
}

export default function ChoiceGroupsPage() {
    return (
        <OwnerPage address={CHOICE_GROUPS}>
            <Groups />
        </OwnerPage>
    );
}

export const config = defineRouteConfig({
    icon: ListCheckbox,
    label: 'groups.title',
    translationNs: 'catalogue',
});
