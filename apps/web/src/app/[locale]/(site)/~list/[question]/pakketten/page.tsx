import { BUILD_ONLY } from '~/lib/build-only';
import { askedQuestion } from '~/server/asked-question';
import { describePackages, PackagesPage } from '~/views/packages-page';

type AskedPackages = PageProps<'/[locale]/~list/[question]/pakketten'>;

export function generateStaticParams() {
    return [{ question: BUILD_ONLY }];
}

export function generateMetadata({ params }: AskedPackages) {
    return describePackages(askedQuestion(params));
}

export default function AskedPackagesPage({ params }: AskedPackages) {
    return <PackagesPage searchParams={askedQuestion(params)} />;
}
