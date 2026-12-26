import { defineRouteConfig } from '@medusajs/admin-sdk';
import { Gift } from '@medusajs/icons';
import {
    Button,
    Container,
    Heading,
    StatusBadge,
    Table,
    Text,
} from '@medusajs/ui';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';

import { PRODUCT_STATUS } from '../../../workflows/catalogue/product-status.ts';
import type { ListedPackage } from '../../../workflows/catalogue/read/read-packages.ts';
import { OwnerOnly } from '../../components/access/owner-only.tsx';
import { useSiteAddress } from '../../components/catalogue/catalogue-client.ts';
import { usePackages } from '../../components/catalogue/package-client.ts';

const COLUMNS = ['photo', 'name', 'status'] as const;

function PackageTable({
    packages,
}: {
    readonly packages: readonly ListedPackage[];
}) {
    const onSite = useSiteAddress();
    const { t } = useTranslation('catalogue');
    return (
        <div className="overflow-x-auto">
            <Table>
                <Table.Header>
                    <Table.Row>
                        {COLUMNS.map((name) => (
                            <Table.HeaderCell key={name}>
                                {t(`packages.list.${name}`)}
                            </Table.HeaderCell>
                        ))}
                    </Table.Row>
                </Table.Header>
                <Table.Body>
                    {packages.map(({ id, name, photoAddress, status }) => (
                        <Table.Row key={id}>
                            <Table.Cell>
                                {photoAddress !== null && (
                                    <img
                                        alt=""
                                        className="my-2 size-10 rounded-lg object-cover"
                                        src={onSite(photoAddress)}
                                    />
                                )}
                            </Table.Cell>
                            <Table.Cell>
                                <Link
                                    className="text-ui-fg-interactive"
                                    to={`/pakketten/${encodeURIComponent(id)}`}
                                >
                                    {name}
                                </Link>
                            </Table.Cell>
                            <Table.Cell>
                                <StatusBadge
                                    color={
                                        status === PRODUCT_STATUS.Published
                                            ? 'green'
                                            : 'grey'
                                    }
                                >
                                    {t(`packages.states.${status}`)}
                                </StatusBadge>
                            </Table.Cell>
                        </Table.Row>
                    ))}
                </Table.Body>
            </Table>
        </div>
    );
}

function Packages() {
    const { t } = useTranslation('catalogue');
    const { data, isError, refetch } = usePackages();
    return (
        <Container className="divide-y p-0">
            <div className="flex flex-wrap items-center justify-between gap-2 px-6 py-4">
                <Heading>{t('packages.title')}</Heading>
                <Button asChild size="small" variant="secondary">
                    <Link to="/pakketten/nieuw">{t('packages.make')}</Link>
                </Button>
            </div>
            {data === undefined ? (
                <div className="flex flex-col items-start gap-y-4 px-6 py-4">
                    <Text size="small">
                        {t(isError ? 'form.failed' : 'form.wait')}
                    </Text>
                    {isError && (
                        <Button
                            onClick={() => void refetch()}
                            size="small"
                            variant="secondary"
                        >
                            {t('packages.retry')}
                        </Button>
                    )}
                </div>
            ) : data.length === 0 ? (
                <Text className="px-6 py-4" size="small">
                    {t('packages.empty')}
                </Text>
            ) : (
                <PackageTable packages={data} />
            )}
        </Container>
    );
}

export default function PackagesPage() {
    const { t } = useTranslation('catalogue');
    return (
        <OwnerOnly
            instead={
                <Container>
                    <Text>{t('packages.ownerOnly')}</Text>
                </Container>
            }
        >
            <Packages />
        </OwnerOnly>
    );
}

export const config = defineRouteConfig({
    icon: Gift,
    label: 'packages.title',
    translationNs: 'catalogue',
});
