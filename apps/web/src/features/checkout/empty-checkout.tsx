import { useTranslations } from 'next-intl';

import { Takeaway } from '~/components/drawings/takeaway';
import { ButtonLink } from '~/components/page/button-link';
import { PageTitle } from '~/components/page/page-title';

export function EmptyCheckout({ orderUrl }: { readonly orderUrl: string }) {
    const t = useTranslations();

    return (
        <div className="grid items-center gap-x-space-52-64 gap-y-space-26-32 desktop:grid-cols-[minmax(0,1fr)_auto] desktop:py-6">
            <div>
                <PageTitle title={t('problems.shop.cartEmpty')} />
                <p className="mt-3 mb-4 desktop:my-6 desktop:text-[20px]">
                    {t('checkout.empty')}
                </p>
                <div>
                    <ButtonLink href={orderUrl}>
                        {t('cart.empty.button')}
                    </ButtonLink>
                </div>
            </div>
            <div className="justify-self-end" aria-hidden>
                <div>
                    <span className="block [&_svg]:h-auto [&_svg]:w-[calc(clamp(130px,19vw,260px)*var(--drawing-scale))] desktop:[&_svg]:me-[4vw] [&>svg]:overflow-visible">
                        <Takeaway />
                    </span>
                </div>
            </div>
        </div>
    );
}
