import { placeRoute } from '~/blocks/product-overview/place-page';
import { PlaceKind } from '~/features/menu/catalogue/selection';
import { BUILD_ONLY } from '~/lib/build-only';

const { describe, Page } = placeRoute(PlaceKind.Ingredient);

export const prefetch = 'partial';

export function generateStaticParams() {
    return [{ term: BUILD_ONLY }];
}

export { Page as default, describe as generateMetadata };
