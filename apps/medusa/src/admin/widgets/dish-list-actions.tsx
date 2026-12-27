import { defineWidgetConfig } from '@medusajs/admin-sdk';
import { Button, Container } from '@medusajs/ui';
import { useTranslation } from 'react-i18next';

import { OwnerOnly } from '../components/access/owner-only.tsx';
import { DishImport } from '../components/catalogue/dish-import.tsx';
import { DishOrder } from '../components/catalogue/dish-order.tsx';
import { NewDish } from '../components/catalogue/new-dish.tsx';

export default function DishListActions() {
    const { t } = useTranslation('catalogue');
    return (
        <OwnerOnly>
            <Container className="flex flex-wrap gap-2">
                <NewDish />
                <DishOrder />
                <DishImport />
                <Button asChild size="small" variant="secondary">
                    <a download href="/admin/shop/dishes/export">
                        {t('export')}
                    </a>
                </Button>
            </Container>
        </OwnerOnly>
    );
}

export const config = defineWidgetConfig({
    id: 'dish-list-actions',
    zone: 'product.list',
});
