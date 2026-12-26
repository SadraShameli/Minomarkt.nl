import { Button, Container, Heading, Text } from '@medusajs/ui';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate, useParams } from 'react-router-dom';

import { OwnerOnly } from '../../../components/access/owner-only.tsx';
import { CopyPackage } from '../../../components/catalogue/copy-package.tsx';
import { usePackage } from '../../../components/catalogue/package-client.ts';
import { PackageForm } from '../../../components/catalogue/package-form.tsx';
import { PreviewButton } from '../../../components/catalogue/preview-button.tsx';
import { VersionList } from '../../../components/catalogue/version-list.tsx';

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
