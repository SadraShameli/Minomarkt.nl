import { Role } from '@minomarkt/shared/values/people';
import { StaffAction } from '@minomarkt/shared/values/staff-actions';

import { hide, inOrder } from '~/modules/staff/access/layouts';

import { Access, Method } from './types';
import type { Address, PartRules, StaffRule } from './types';

const PAGES_WITH_DATA = [
    'price_list.details',
    'product_category.details',
    'product_tag.details',
] as const;

const IMPORT_BODY = { sizeLimit: '3mb' } as const;

function reads(role: Role, ...addresses: readonly Address[]): StaffRule[] {
    return addresses.map((address) => ({
        address,
        method: Method.Get,
        role,
    }));
}

function edits(method: Method, ...addresses: readonly Address[]): StaffRule[] {
    return addresses.map((address) => ({
        action: StaffAction.CatalogueEdit,
        address,
        method,
        role: Access.Owner,
    }));
}

export const catalogue: PartRules = {
    layouts: [
        {
            roles: Object.values(Role),
            widgets: {
                ...hide(
                    'core:JsonViewSection',
                    'core:MetadataSection',
                    'core:ProductMediaSection',
                    'core:ProductOptionSection',
                    'core:ProductSalesChannelSection',
                    'core:ProductShippingProfileSection',
                    'core:ProductVariantSection',
                ),
                ...inOrder(
                    'hidden-product',
                    'package-editor',
                    'dish-photos',
                    'dish-price-vat',
                    'dish-offer',
                    'dish-stock-availability',
                    'dish-choices',
                    'dish-terms',
                    'dish-extras',
                    'dish-texts',
                    'dish-google',
                    'local-addresses',
                    'dish-versions',
                ),
                ...inOrder('dish-visibility', 'dish-preorder'),
                'core:ProductOrganizationSection': { order: 3 },
                'core:ProductAttributeSection': { order: 4 },
            },
            zone: 'product.details',
        },
        {
            roles: Object.values(Role),
            widgets: { 'widget:dish-list-actions': { order: -1 } },
            zone: 'product.list',
        },
        ...PAGES_WITH_DATA.map((zone) => ({
            roles: Object.values(Role),
            widgets: hide('core:JsonViewSection', 'core:MetadataSection'),
            zone,
        })),
    ],
    rules: [
        ...reads(
            Access.Staff,
            '/admin/shop/availability',
            '/admin/shop/dishes',
            '/admin/shop/dishes/:id',
            '/admin/shop/packages',
            '/admin/shop/packages/:id',
        ),
        ...reads(
            Access.Owner,
            '/admin/shop/categories/:id',
            '/admin/shop/choice-groups',
            '/admin/shop/choice-groups/:id',
            '/admin/shop/dishes/export',
            '/admin/shop/local-addresses/:kind/:id',
            '/admin/shop/offers',
            '/admin/shop/offers/:id',
            '/admin/shop/price-history',
            '/admin/shop/terms',
            '/admin/shop/terms/:id',
            '/admin/shop/versions',
            '/admin/locales',
            '/admin/locales/:code',
            '/admin/translations',
            '/admin/translations/entities',
            '/admin/translations/settings',
            '/admin/translations/statistics',
        ),
        ...edits(Method.Post, '/admin/translations/batch'),
        {
            action: StaffAction.AvailabilitySet,
            address: '/admin/shop/availability',
            method: Method.Post,
            role: Access.Staff,
        },
        ...edits(
            Method.Post,
            '/admin/inventory-items/:id',
            '/admin/inventory-items/:id/location-levels/:location_id',
            '/admin/shop/dishes/:id/stock',
        ).map((rule) => ({ ...rule, action: StaffAction.DishStock })),
        {
            action: StaffAction.DishChoice,
            address: '/admin/shop/dishes/:id/choices',
            method: Method.Post,
            role: Access.Owner,
        },
        ...edits(
            Method.Post,
            '/admin/price-lists',
            '/admin/price-lists/:id',
            '/admin/price-lists/:id/prices/batch',
            '/admin/price-lists/:id/products',
            '/admin/product-categories',
            '/admin/product-categories/:id',
            '/admin/product-categories/:id/products',
            '/admin/product-tags',
            '/admin/product-tags/:id',
            '/admin/products/:id',
            '/admin/shop/catalogue-order',
            '/admin/shop/categories/:id',
            '/admin/shop/choice-groups',
            '/admin/shop/choice-groups/:id',
            '/admin/shop/dishes',
            '/admin/shop/dishes/:id',
            '/admin/shop/dishes/:id/copy',
            '/admin/shop/local-addresses/:kind/:id',
            '/admin/shop/offers',
            '/admin/shop/offers/:id',
            '/admin/shop/packages',
            '/admin/shop/packages/:id',
            '/admin/shop/terms',
            '/admin/shop/terms/:id',
            '/admin/shop/terms/:id/join',
            '/admin/shop/versions/:id/restore',
        ),
        ...edits(
            Method.Post,
            '/admin/shop/dishes/:id/preview',
            '/admin/shop/packages/price',
        ).map((rule) => ({ ...rule, limit: [] })),
        ...edits(
            Method.Delete,
            '/admin/price-lists/:id',
            '/admin/product-categories/:id',
            '/admin/product-tags/:id',
            '/admin/products/:id',
            '/admin/shop/choice-groups/:id',
            '/admin/shop/offers/:id',
            '/admin/shop/terms/:id',
        ),
        ...edits(
            Method.Post,
            '/admin/shop/dishes/import',
            '/admin/shop/dishes/import/look',
        ).map((rule) => ({ ...rule, body: IMPORT_BODY })),
    ],
};
