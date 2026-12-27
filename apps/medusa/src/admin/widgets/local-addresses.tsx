import { defineWidgetConfig } from '@medusajs/admin-sdk';
import type {
    AdminProduct,
    AdminProductCategory,
    AdminProductTag,
    DetailWidgetProps,
} from '@medusajs/framework/types';
import { AddressKind } from '@minomarkt/shared/values/catalogue';

import { OwnerOnly } from '~/admin/components/access/owner-only';
import { LocalAddresses } from '~/admin/components/catalogue/local-addresses';
import { HiddenProduct, PACKAGE_TYPE } from '~/lib/hidden-products';

type Thing = AdminProduct | AdminProductCategory | AdminProductTag;

const HIDDEN: readonly string[] = Object.values(HiddenProduct);

function kindOf(thing: Thing): AddressKind | null {
    if ('value' in thing) {
        return AddressKind.Tag;
    }
    if (!('variants' in thing)) {
        return AddressKind.Category;
    }
    if (HIDDEN.includes(thing.handle)) {
        return null;
    }
    return thing.type?.value === PACKAGE_TYPE
        ? AddressKind.Package
        : AddressKind.Dish;
}

export default function LocalAddressesOfThing({
    data,
}: DetailWidgetProps<Thing>) {
    const kind = kindOf(data);
    return kind === null ? null : (
        <OwnerOnly>
            <LocalAddresses id={data.id} key={data.id} kind={kind} />
        </OwnerOnly>
    );
}

export const config = defineWidgetConfig({
    id: 'local-addresses',
    zone: [
        'product.details',
        'product_category.details',
        'product_tag.details',
    ],
});
