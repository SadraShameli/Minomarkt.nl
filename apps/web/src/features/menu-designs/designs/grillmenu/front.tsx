import type { grillmenuSettings } from '~/content/designs/grillmenu';
import type { DesignSource } from '~/features/menu-designs/designs/design';
import { ScreenTheme } from '~/features/menu-designs/format/screen-format';
import { HalalSeal } from '~/features/menu-designs/kit/halal-seal';
import { FactValues } from '~/features/menu-designs/kit/items/index';
import { FillingPhoto, ShopLogo } from '~/features/menu-designs/kit/photos';
import { Sheet } from '~/features/menu-designs/kit/sheet';
import { PIZZA_FACT_GROUPS } from '~/features/menu-designs/menu/fact';
import type { MenuItem } from '~/features/menu-designs/menu/menu-item';
import {
    type Section,
    sectionsOf,
} from '~/features/menu-designs/menu/sections';

import { balanceColumns } from './balance';
import { FrontSection, RaisedSection } from './front-section';
import { LABEL, LINE, SHEET, STRONG } from './looks';

interface FrontColumnProps {
    readonly photo?: MenuItem | null;
    readonly sections: readonly Section[];
}

function FrontColumn({ photo = null, sections }: FrontColumnProps) {
    return (
        <div className="flex min-h-0 min-w-0 flex-col gap-[calc(16px*var(--kit-fit,1))]">
            {sections.map((section) => (
                <FrontSection key={section.category.id} section={section} />
            ))}
            <FillingPhoto item={photo} />
        </div>
    );
}

export function GrillMenuFront({
    menu,
    t,
    values,
}: DesignSource<typeof grillmenuSettings>) {
    const { business } = menu;
    const categoryIds = values.grillmenu_front_categories;
    const [raised, ...others] = sectionsOf(menu, categoryIds);
    const [photo = null] = menu.itemsById(values.grillmenu_front_photo);
    const facts = menu.facts(categoryIds, PIZZA_FACT_GROUPS);
    const [first, last] = balanceColumns(others);

    return (
        <Sheet className={SHEET}>
            <header className="flex items-center gap-[28px] px-[40px] pt-[28px]">
                <ShopLogo
                    business={business}
                    className="block h-[70px] w-auto"
                />
                <div className="flex min-w-0 flex-[1_1_0%] flex-col gap-[8px] border-s border-kit-line ps-[28px]">
                    <h1
                        className="overflow-hidden pb-[0.1em] rtl:-mt-[0.24em] rtl:-mb-[0.14em] rtl:pt-[0.24em] rtl:pb-[0.24em] text-[length:calc(38px*var(--kit-title-fit,1))] leading-[0.95] font-bold tracking-[-0.02em] whitespace-nowrap text-kit-ink"
                        data-fit-title
                    >
                        {menu.titleOr(
                            values.grillmenu_front_title,
                            categoryIds,
                        )}
                    </h1>
                    <p className="text-[13px] leading-[1.3] font-medium text-kit-quiet">
                        {values.grillmenu_front_intro}
                    </p>
                    <p className={LABEL}>{values.grillmenu_front_eyebrow}</p>
                </div>
                <HalalSeal className="size-[64px]" />
            </header>
            <div
                className="flex min-h-0 flex-[1_1_0%] flex-col gap-[calc(20px*var(--kit-fit,1))] overflow-hidden px-[40px] py-[14px]"
                data-fit-own
            >
                {raised && <RaisedSection section={raised} />}
                <div className="grid flex-[1_0_auto] grid-cols-2 items-stretch gap-x-[32px]">
                    <FrontColumn sections={first} />
                    <FrontColumn photo={photo} sections={last} />
                </div>
            </div>
            <footer
                className="flex flex-col gap-[8px] bg-kit-tint px-[40px] pt-[12px] pb-[22px]"
                data-screen-theme={ScreenTheme.Light}
            >
                {facts.length > 0 && (
                    <div className="flex gap-[48px]">
                        {facts.map(({ label, values: answers }) => (
                            <div
                                className="flex flex-col gap-[3px]"
                                key={label}
                            >
                                <span className={LABEL}>{label}</span>
                                <span className="text-[13px] font-medium text-kit-ink">
                                    <FactValues values={answers} />
                                </span>
                            </div>
                        ))}
                    </div>
                )}
                <div className={LINE}>
                    <span>
                        {business.addressLine} ·{' '}
                        <strong className={STRONG}>{business.phone}</strong> ·{' '}
                        {business.siteHost} ·{' '}
                        {t('alsoOrderVia', {
                            service: business.deliveryService,
                        })}
                    </span>
                </div>
            </footer>
        </Sheet>
    );
}
