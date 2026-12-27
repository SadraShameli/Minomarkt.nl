import { PhotoFrame, ShopLogo } from '~/features/menu-designs/kit/photos';
import { cn } from '~/lib/utils';

import { MenuColumn } from './menu-column';
import { OrderPanel } from './order-panel';
import { PANEL, TrifoldSheet, type TrifoldSideProps } from './trifold-sheet';

function CoverPanel({
    menu: { business },
    values,
}: Pick<TrifoldSideProps, 'menu' | 'values'>) {
    return (
        <section
            className={cn(
                PANEL,
                'px-[32px] pt-[40px] before:absolute before:inset-x-0 before:bottom-0 before:h-[256px] before:bg-kit-accent',
            )}
        >
            <ShopLogo
                business={business}
                className="relative block h-[78px] w-auto self-start"
            />
            <h1
                className="relative mt-[34px] text-[length:calc(80px*var(--kit-title-fit,1))] leading-[0.88] font-bold tracking-[-0.035em] text-balance text-kit-ink rtl:leading-[1.15]"
                data-fit-title
            >
                {values.trifold_cover_title}{' '}
                <span className="text-kit-accent">
                    {values.trifold_cover_accent}
                </span>
            </h1>
            <p className="relative mt-[16px] max-w-[290px] text-[15px] leading-[1.45] font-medium text-pretty text-kit-quiet">
                {values.trifold_cover_intro}
            </p>
            <PhotoFrame
                alternativeText={business.locality}
                className="z-2 mt-[26px] h-[232px] w-full [--kit-photo-tilt:3deg]"
                photo={business.storePhoto}
            />
            <p className="absolute inset-x-[32px] bottom-[38px] z-2 text-[22px] leading-[1.3] font-bold tracking-[-0.01em] text-pretty text-white">
                {values.trifold_cover_tagline}
            </p>
        </section>
    );
}

export function TrifoldOutside({ layout, menu, values }: TrifoldSideProps) {
    return (
        <TrifoldSheet>
            <MenuColumn
                categoryIds={layout.flap}
                excluded={layout.boxedDishes}
                isFlap
                menu={menu}
                subtitle={values.trifold_flap_eyebrow}
                title={values.trifold_flap_title}
            />
            <OrderPanel layout={layout} menu={menu} values={values} />
            <CoverPanel menu={menu} values={values} />
        </TrifoldSheet>
    );
}
