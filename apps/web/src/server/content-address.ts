import { LinkKind } from '~/content/fields/link';
import { apiRoutes, routes } from '~/lib/routes';

type ContentKind =
    typeof LinkKind.Article | typeof LinkKind.File | typeof LinkKind.Page;

export function addressOf(kind: ContentKind, address: string): string {
    switch (kind) {
        case LinkKind.Article: {
            return routes.article(address);
        }
        case LinkKind.File: {
            return apiRoutes.mediaFile(address);
        }
        case LinkKind.Page: {
            return address === routes.home ? address : `/${address}/`;
        }
    }
}
