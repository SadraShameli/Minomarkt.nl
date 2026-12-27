import { useTranslations } from 'next-intl';

import type { DesignScreen } from '~/features/menu-designs/designs/design';
import {
    SCREEN_FORMATS,
    type ScreenFormat,
} from '~/features/menu-designs/format/screen-format';
import { HalalSeal } from '~/features/menu-designs/kit/halal-seal';
import { Legend, Subtitle } from '~/features/menu-designs/kit/items';
import { ShopLogo } from '~/features/menu-designs/kit/photos';
import { Sheet } from '~/features/menu-designs/kit/sheet';
import type { MenuIndex } from '~/features/menu-designs/menu/menu-index';
import { withDots } from '~/features/menu-designs/words';
import { cn } from '~/lib/utils';

import { type ExtraPage, extraPages, type Placement } from './extra-pages';
import { ExtraSections } from './extra-sections';

const SHEET_LOOKS: Readonly<Record<string, string>> = {
    [SCREEN_FORMATS.a4Landscape.key]:
        'px-[32px] pt-[40px] pb-[30px] [--kit-item-padding:2px] [--kit-item-price-gap:6px] [--kit-scale:0.47]',
    [SCREEN_FORMATS.a4Portrait.key]:
        'p-[40px] [--kit-extra-title:44px] [--kit-item-price-gap:8px] [--kit-scale:0.45]',
    [SCREEN_FORMATS.a5Portrait.key]:
        'px-[40px] pt-[34px] pb-[30px] [--kit-scale:0.52]',
};

interface ExtraSheetProps {
    readonly format: ScreenFormat;
    readonly menu: MenuIndex;
    readonly page: ExtraPage;
    readonly title: string;
}

function ExtraSheet({
    format,
    menu: { business },
    page,
    title,
}: ExtraSheetProps) {
    const t = useTranslations('menuSheets');
    const places = Array.from(
        { length: format.extraPage.columns },
        (_, place) => place,
    );

    return (
        <Sheet className={cn('flex flex-col', SHEET_LOOKS[format.key])}>
            <header className="flex items-end justify-between gap-[20px]">
                <div className="flex min-w-0 flex-col gap-[10px]">
                    <h1 className="text-[length:var(--kit-extra-title,34px)] leading-none font-bold tracking-[-0.03em] text-balance text-kit-ink rtl:leading-[1.15]">
                        {title}
                    </h1>
                    <Subtitle text={t('alsoOnCard')} />
                </div>
                <div className="flex shrink-0 items-center gap-[14px]">
                    <ShopLogo
                        business={business}
                        className="block h-[40px] w-auto"
                    />
                    <HalalSeal className="size-[50px]" />
                </div>
            </header>
            <div className="mt-[20px] grid min-h-0 flex-[1_1_0%] auto-cols-[minmax(0,1fr)] grid-flow-col gap-x-[28px]">
                {places.map((place) => (
                    <div
                        className="flex min-h-0 min-w-0 flex-col gap-[calc(18px*var(--kit-fit,1))] overflow-hidden"
                        data-fit-column
                        key={place}
                    >
                        <ExtraSections column={page.columns[place] ?? []} />
                    </div>
                ))}
            </div>
            <footer className="mt-[16px] flex flex-none items-center justify-between gap-[16px] border-t border-kit-line pt-[10px]">
                <Legend />
                <span className="text-end text-[12px] leading-[1.4] font-medium text-kit-quiet">
                    {withDots([business.addressLine, business.phone])}
                </span>
            </footer>
        </Sheet>
    );
}

interface ExtraScreensInput {
    readonly format: ScreenFormat;
    readonly menu: MenuIndex;
    readonly placement: Placement;
}

export function extraScreens({
    format,
    menu,
    placement,
}: ExtraScreensInput): DesignScreen[] {
    return extraPages({ format, menu, placement }).map((page, place) => {
        const title = menu.title(page.categoryIds);
        return {
            content: (
                <ExtraSheet
                    format={format}
                    menu={menu}
                    page={page}
                    title={title}
                />
            ),
            key: `meer-${place + 1}`,
            title,
        };
    });
}
