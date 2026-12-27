import { defineWidgetConfig } from '@medusajs/admin-sdk';
import { Container } from '@medusajs/ui';
import { useTranslation } from 'react-i18next';

import { OwnerOnly } from '~/admin/components/access/owner-only';
import { DishImport } from '~/admin/components/catalogue/dish-import';
import { DishOrder } from '~/admin/components/catalogue/dish-order';
import { NewDish } from '~/admin/components/catalogue/new-dish';
import { FileButton } from '~/admin/components/file-button';

export default function DishListActions() {
    const { t } = useTranslation('catalogue');
    return (
        <OwnerOnly>
            <Container className="flex flex-wrap gap-2">
                <NewDish />
                <DishOrder />
                <DishImport />
                <FileButton
                    address="/admin/shop/dishes/export"
                    name="gerechten.csv"
                >
                    {t('export')}
                </FileButton>
            </Container>
        </OwnerOnly>
    );
}

export const config = defineWidgetConfig({
    id: 'dish-list-actions',
    zone: 'product.list',
});
