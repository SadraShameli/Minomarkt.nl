import { placeRoute } from '~/blocks/product-overview/place-page';
import { PlaceKind } from '~/features/menu/catalogue/selection';

const { describe, Page } = placeRoute(PlaceKind.Tag);

export const generateMetadata = describe;

export default Page;
