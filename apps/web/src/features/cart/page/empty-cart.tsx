import { useTranslations } from 'next-intl';

import { Takeaway } from '~/components/drawings/takeaway';
import { ButtonLink } from '~/components/page/button-link';
import { PageTitle } from '~/components/page/page-title';
import {
    Empty,
    EmptyContent,
    EmptyDescription,
    EmptyHeader,
    EmptyMedia,
} from '~/components/ui/empty';

import { CART_TITLE_ID } from './line-focus';

export function EmptyCart({ orderUrl }: { readonly orderUrl: string }) {
    const t = useTranslations('cart.empty');
    const shop = useTranslations('problems.shop');

    return (
        <Empty className="relative rounded-none bg-transparent p-0 desktop:grid desktop:grid-cols-[minmax(0,1fr)_auto] desktop:items-center desktop:gap-x-16 desktop:gap-y-8 desktop:p-0">
            <div className="self-start">
                <EmptyHeader>
                    <PageTitle
                        className="outline-none"
                        id={CART_TITLE_ID}
                        tabIndex={-1}
                        title={shop('cartEmpty')}
                    />
                    <EmptyDescription className="mt-3 desktop:mt-6 desktop:text-[20px]">
                        {t('text')}
                    </EmptyDescription>
                </EmptyHeader>
                <EmptyContent className="mt-4 desktop:mt-6">
                    <ButtonLink href={orderUrl}>{t('button')}</ButtonLink>
                </EmptyContent>
            </div>
            <EmptyMedia
                className="absolute end-0 -bottom-14 mb-0 w-[110px] rotate-5 drop-shadow-[0_10px_9px] drop-shadow-primary-950/26 desktop:relative desktop:bottom-auto desktop:me-[clamp(0px,6vw,96px)] desktop:mb-[calc(-40px-var(--spacing-panel))] desktop:w-[clamp(220px,min(26vw,42svh),380px)] desktop:self-end"
                aria-hidden
            >
                <div>
                    <span className="block [&_svg]:h-auto [&_svg]:w-full [&_svg]:drop-shadow-none [&>svg]:overflow-visible">
                        <Takeaway />
                    </span>
                </div>
            </EmptyMedia>
        </Empty>
    );
}
