import { placeRoute } from '~/blocks/product-overview/place-page';
import { PlaceKind } from '~/features/menu/catalogue/selection';

const { describe, Page } = placeRoute(PlaceKind.Allergen);

export const generateMetadata = describe;

export default Page;
