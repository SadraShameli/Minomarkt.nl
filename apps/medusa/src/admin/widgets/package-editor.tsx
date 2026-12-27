import { defineWidgetConfig } from '@medusajs/admin-sdk';
import type {
    AdminProduct,
    DetailWidgetProps,
} from '@medusajs/framework/types';
import { Button, Container, Heading, Text } from '@medusajs/ui';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';

import { OwnerOnly } from '~/admin/components/access/owner-only';
import { PACKAGE_TYPE } from '~/lib/hidden-products';

export default function PackageEditor({
    data: { id, type },
}: DetailWidgetProps<AdminProduct>) {
    const { t } = useTranslation('catalogue');
    return type?.value === PACKAGE_TYPE ? (
        <OwnerOnly>
            <Container className="flex flex-wrap items-center justify-between gap-4">
                <div>
                    <Heading level="h2">{t('packages.form')}</Heading>
                    <Text className="text-ui-fg-subtle" size="small">
                        {t('packages.editorHint')}
                    </Text>
                </div>
                <Button asChild size="small" variant="secondary">
                    <Link to={`/pakketten/${encodeURIComponent(id)}`}>
                        {t('packages.edit')}
                    </Link>
                </Button>
            </Container>
        </OwnerOnly>
    ) : null;
}

export const config = defineWidgetConfig({
    id: 'package-editor',
    zone: 'product.details',
});
