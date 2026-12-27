import { LinkKind } from '~/content/fields/link';
import type { ShopItemKind } from '~/content/fields/shop-items';
import { apiRoutes, routes } from '~/lib/routes';

type KindWithAddress =
    Exclude<LinkKind, typeof LinkKind.OwnAddress> | typeof ShopItemKind.Tag;

export function addressOf(kind: KindWithAddress, address: string): string {
    if (address === routes.home) {
        return address;
    }
    if (kind === LinkKind.File) {
        return apiRoutes.mediaFile(address);
    }
    return kind === LinkKind.Page ? `/${address}/` : routes[kind](address);
}
