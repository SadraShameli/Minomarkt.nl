import { Box } from '~/features/menu-designs/kit/boxes';
import { HalalSeal } from '~/features/menu-designs/kit/halal-seal';
import {
    ChipList,
    ItemList,
    SectionTitle,
} from '~/features/menu-designs/kit/items/index';
import {
    CaptionPlace,
    DishPhoto,
    ShopLogo,
} from '~/features/menu-designs/kit/photos';
import { KnownGroup } from '~/features/menu-designs/menu/fact';
import { groupTitle, optionLabels } from '~/features/menu-designs/menu/menu-item';

import { type CardProps, CardSheet } from './card';

export function GrillCard({ boxed, source: { menu, values } }: CardProps) {
    const { business } = menu;
    const categories = values.table_grill_categories;
    const [photo = null] = menu.itemsById(values.table_grill_photo);
    const boxItems = menu.itemsById(values.table_grill_box_products);

    return (
        <CardSheet
            business={business}
            head={
                <>
                    <div className="flex items-center justify-between gap-[16px]">
                        <ShopLogo
                            business={business}
                            className="block h-[46px] w-auto"
                        />
                        <HalalSeal className="size-[58px]" />
                    </div>
                    <h1
                        className="mt-[14px] text-[length:calc(58px*var(--kit-title-fit,1))] leading-[0.95] font-bold tracking-[-0.03em] text-kit-ink rtl:leading-[1.15]"
                        data-fit-title
                    >
                        {values.table_grill_title}{' '}
                        <span className="text-kit-accent">
                            {values.table_grill_accent}
                        </span>
                    </h1>
                    <DishPhoto
                        captionPlace={CaptionPlace.Inside}
                        className="mt-[18px] h-[150px] w-full [--kit-photo-tilt:-2deg]"
                        hasName
                        item={photo}
                    />
                </>
            }
        >
            <SectionTitle
                aside={values.table_grill_aside}
                title={menu.title(categories)}
            />
            <ItemList items={menu.items(categories, boxed)} />
            {boxItems.length > 0 && (
                <Box isRaised>
                    <ItemList items={boxItems} />
                    <ChipList
                        isInline
                        names={optionLabels(boxItems, KnownGroup.Glaze)}
                        title={groupTitle(boxItems, KnownGroup.Glaze)}
                    />
                </Box>
            )}
        </CardSheet>
    );
}
