import { SideTitleBox } from '~/features/menu-designs/kit/boxes';
import { DrinksBox } from '~/features/menu-designs/kit/drinks';
import {
    CategoryGroups,
    GroupedItems,
    SectionTitle,
    Subtitle,
} from '~/features/menu-designs/kit/items/index';
import { DishPhoto } from '~/features/menu-designs/kit/photos';
import { type MenuItem, sizesOf } from '~/features/menu-designs/menu/menu-item';

import { type CardProps, CardSheet } from './card';

export function inTwoColumns(
    items: readonly MenuItem[],
): readonly [left: MenuItem[], right: MenuItem[]] {
    const single = items.filter((item) => sizesOf(item).length === 0);
    const sized = items.filter((item) => sizesOf(item).length > 0);
    const half = Math.ceil(single.length / 2);
    return [single.slice(0, half), [...single.slice(half), ...sized]];
}

export function KapsalonCard({ boxed, source: { menu, values } }: CardProps) {
    const main = values.table_kapsalon_categories;
    const second = values.table_second_categories;
    const drinks = values.table_drinks_categories;
    const [photo = null] = menu.itemsById(values.table_kapsalon_photo);
    const title = values.table_kapsalon_title || menu.firstName(main);
    const [left, right] = inTwoColumns(menu.items(second, boxed));

    return (
        <CardSheet
            business={menu.business}
            hasLogoBelow
            head={
                <div className="flex items-end justify-between gap-[20px]">
                    <div className="flex min-w-0 flex-col gap-[6px]">
                        <h1
                            className="text-[length:calc(50px*var(--kit-title-fit,1))] leading-[0.95] font-bold tracking-[-0.03em] text-kit-ink rtl:leading-[1.15]"
                            data-fit-title
                        >
                            {title}
                        </h1>
                        <Subtitle text={values.table_kapsalon_eyebrow} />
                    </div>
                    <DishPhoto
                        className="h-[76px] w-[158px] [--kit-photo-tilt:3deg]"
                        item={photo}
                    />
                </div>
            }
        >
            <CategoryGroups
                afterFirst={
                    <SideTitleBox
                        isRaised
                        items={menu.itemsById(
                            values.table_kapsalon_box_products,
                        )}
                        title={values.table_kapsalon_box_title}
                    />
                }
                categoryIds={main}
                excluded={boxed}
                hiddenName={title}
                menu={menu}
            />
            {second.length > 0 && (
                <div className="mt-[calc(32*var(--kit-fit-unit))]">
                    <SectionTitle title={menu.title(second)} />
                    <div className="grid grid-cols-2 gap-x-[24px]">
                        <div>
                            <GroupedItems items={left} />
                        </div>
                        <div>
                            <GroupedItems items={right} />
                        </div>
                    </div>
                </div>
            )}
            <DrinksBox
                className="mt-[calc(14px*var(--kit-fit,1))]"
                items={menu.items(drinks)}
                title={menu.title(drinks)}
            />
        </CardSheet>
    );
}
