import { placeRoute } from '~/blocks/product-overview/place-page';
import { PlaceKind } from '~/features/menu/catalogue/selection';

const { describe, Page } = placeRoute(PlaceKind.Ingredient);

export const generateMetadata = describe;

export default Page;
