import { NOTHING_ASKED } from '~/lib/list-question';
import { describePackages, PackagesPage } from '~/views/packages-page';

export const prefetch = 'partial';

export function generateMetadata() {
    return describePackages(NOTHING_ASKED);
}

export default function AllPackagesPage() {
    return <PackagesPage searchParams={NOTHING_ASKED} />;
}
