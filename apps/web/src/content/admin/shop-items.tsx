import { isProblem } from '@minomarkt/shared/shapes/answers';
import type { TextFieldServerProps } from 'payload';

import type { ShopItemKind } from '~/content/fields/shop-items';
import { readNames } from '~/content/utilities/shop-item-names';
import { readMenu } from '~/server/shop';

import { ShopItemSelect } from './shop-item-select';

interface ShopItemsProps extends TextFieldServerProps {
    readonly kind: ShopItemKind;
}

export async function ShopItems({
    clientField,
    field,
    kind,
    path,
    readOnly,
}: ShopItemsProps) {
    const menu = await readMenu();
    const names = isProblem(menu) ? null : readNames(menu)[kind];
    return (
        <ShopItemSelect
            description={clientField.admin?.description}
            hasMany={field.hasMany === true}
            label={clientField.label}
            name={field.name}
            options={
                names &&
                Array.from(names, ([value, label]) => ({ label, value }))
            }
            path={path}
            readOnly={readOnly}
            required={field.required}
        />
    );
}
