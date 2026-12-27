import { Button, Container, Heading, Text } from '@medusajs/ui';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate, useParams } from 'react-router-dom';

import { OwnerOnly } from '~/admin/components/access/owner-only';
import { CopyPackage } from '~/admin/components/catalogue/copy-package';
import { usePackage } from '~/admin/components/catalogue/package-client';
import { PackageForm } from '~/admin/components/catalogue/package-form';
import { PreviewButton } from '~/admin/components/catalogue/preview-button';
import { VersionList } from '~/admin/components/catalogue/version-list';

const LIST = '/pakketten';
const NEW = 'nieuw';

function Top({
    children,
    title,
}: {
    readonly children?: ReactNode;
    readonly title: string;
}) {
    const { t } = useTranslation('catalogue');
    return (
        <Container className="flex flex-col items-start gap-y-4">
            <Link className="text-ui-fg-interactive" to={LIST}>
                {t('packages.back')}
            </Link>
            <Heading>{title}</Heading>
            {children}
        </Container>
    );
}

function NewPackage() {
    const { t } = useTranslation('catalogue');
    const navigate = useNavigate();
    return (
        <>
            <Top title={t('packages.newTitle')} />
            <PackageForm
                onSaved={(id) =>
                    void navigate(`${LIST}/${encodeURIComponent(id)}`, {
                        replace: true,
                    })
                }
                stored={null}
            />
        </>
    );
}

function StoredPackage({ id }: { readonly id: string }) {
    const { t } = useTranslation('catalogue');
    const navigate = useNavigate();
    const { data, isError, refetch } = usePackage(id);
    if (data === undefined) {
        return (
            <Top title={t('packages.title')}>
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
            </Top>
        );
    }
    return (
        <>
            <Top title={data.package.title}>
                <PreviewButton productId={id} />
                <CopyPackage
                    onCopied={(copyId) =>
                        void navigate(`${LIST}/${encodeURIComponent(copyId)}`)
                    }
                    stored={data}
                />
                <Link
                    className="text-ui-fg-interactive"
                    to={`/products/${encodeURIComponent(id)}`}
                >
                    {t('packages.productPage')}
                </Link>
            </Top>
            <PackageForm stored={data} />
            <VersionList productId={id} />
        </>
    );
}

export default function PackagePage() {
    const { id = NEW } = useParams();
    const { t } = useTranslation('catalogue');
    return (
        <OwnerOnly
            instead={
                <Container>
                    <Text>{t('packages.ownerOnly')}</Text>
                </Container>
            }
        >
            <div className="flex flex-col gap-y-3" key={id}>
                {id === NEW ? <NewPackage /> : <StoredPackage id={id} />}
            </div>
        </OwnerOnly>
    );
}
