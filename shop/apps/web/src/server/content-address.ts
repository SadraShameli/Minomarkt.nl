import { HOME_ADDRESS } from '~/content/fields/address';
import { LinkKind } from '~/content/fields/link';
import { ShopItemKind } from '~/content/fields/shop-items';

type KindWithAddress =
    | Exclude<LinkKind, typeof LinkKind.OwnAddress>
    | typeof ShopItemKind.Tag;

const FOLDERS: Readonly<Record<KindWithAddress, string>> = {
    [LinkKind.Page]: '',
    [LinkKind.Article]: 'kennisbank/',
    [LinkKind.Dish]: 'product/',
    [LinkKind.Category]: 'product-category/',
    [LinkKind.Package]: 'pakketten/',
    [ShopItemKind.Tag]: 'product-tag/',
};

export function addressOf(kind: KindWithAddress, address: string): string {
    return address === HOME_ADDRESS
        ? HOME_ADDRESS
        : `/${FOLDERS[kind]}${address}/`;
}
