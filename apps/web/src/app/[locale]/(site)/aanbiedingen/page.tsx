import { describeOffers, OffersPage } from '~/views/offers-page';

export const prefetch = 'partial';

export function generateMetadata() {
    return describeOffers();
}

export default function AllOffersPage() {
    return <OffersPage />;
}
