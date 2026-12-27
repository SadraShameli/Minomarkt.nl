import { HalalSeal } from '~/features/menu-designs/kit/halal-seal';
import { DishPhoto, ShopLogo } from '~/features/menu-designs/kit/photos';
import { PriceBadge } from '~/features/menu-designs/kit/price-badge';
import { Sheet } from '~/features/menu-designs/kit/sheet';
import { pickupGroup } from '~/features/menu-designs/menu/business';
import { withDots } from '~/features/menu-designs/words';

import { CARD, type CardSource, LABEL, QUIET } from './card-page';

export function Cover({ menu, t, values }: CardSource) {
    const { business } = menu;
    const [dish] = menu.itemsById(values.menucard_cover_photo);
    const hours = pickupGroup(business);

    return (
        <Sheet className={`${CARD} flex-col`}>
            <header className="flex items-center justify-between px-[56px] pt-[48px]">
                <ShopLogo
                    business={business}
                    className="block h-[96px] w-auto"
                />
                <HalalSeal className="size-[84px]" />
            </header>
            <div className="flex flex-col gap-[20px] px-[56px] pt-[56px]">
                <h1
                    className="text-[length:calc(104px*var(--kit-title-fit,1))] leading-[0.92] font-bold tracking-[-0.03em] text-balance text-kit-ink rtl:leading-[1.15]"
                    data-fit-title
                >
                    {values.menucard_cover_title}
                </h1>
                <p className="max-w-[520px] text-[20px] leading-[1.45] font-medium text-kit-quiet">
                    {values.menucard_cover_intro}
                </p>
            </div>
            <div className="relative mx-[56px] mt-[40px] min-h-0 flex-[1_1_0%]">
                {dish && (
                    <>
                        <DishPhoto className="size-full" item={dish} />
                        <PriceBadge
                            className="absolute -end-[12px] -bottom-[28px] z-2 [--kit-scale:0.66]"
                            hasName
                            item={dish}
                        />
                    </>
                )}
            </div>
            <footer
                className="mt-[56px] flex items-end justify-between gap-[24px] bg-kit-panel px-[56px] pt-[28px] pb-[36px] text-kit-ink"
                data-kit-panel
            >
                <div className="flex min-w-0 flex-col gap-[6px]">
                    <span className={LABEL}>
                        {values.menucard_cover_services}
                    </span>
                    <span className="text-[20px] font-semibold">
                        {withDots([business.streetAndCity, business.locality])}
                    </span>
                    <span className={QUIET}>
                        {withDots([
                            business.phone,
                            business.siteHost,
                            t('alsoOrderVia', {
                                service: business.deliveryService,
                            }),
                        ])}
                    </span>
                </div>
                {hours && (
                    <div className="flex flex-col gap-[4px] text-end text-[14px] font-medium whitespace-nowrap text-kit-quiet tabular-nums">
                        {hours.rows.map(({ days, hours: times }) => (
                            <span key={days}>
                                {days} {times}
                            </span>
                        ))}
                    </div>
                )}
            </footer>
        </Sheet>
    );
}
