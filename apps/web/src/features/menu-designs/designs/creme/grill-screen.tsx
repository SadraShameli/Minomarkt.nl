import { GlazePanel, SideTitleBox } from '~/features/menu-designs/kit/boxes';
import {
    GroupedItems,
    ItemList,
    Legend,
    SectionTitle,
} from '~/features/menu-designs/kit/items/index';

import { CremeBody, CremeColumn, CremeSheet } from './creme-sheet';
import { PhotoPair } from './photo-pair';
import type { ScreenProps } from './placement';

export function GrillScreen({
    boxed,
    source: { menu, values },
    title,
}: ScreenProps) {
    const left = values.creme_grill_left_categories;
    const right = values.creme_grill_right_categories;

    return (
        <CremeSheet
            body={CremeBody.Grill}
            business={menu.business}
            eyebrow={values.creme_grill_eyebrow}
            title={title}
        >
            <CremeColumn>
                <SectionTitle
                    intro={values.creme_grill_left_intro}
                    title={menu.title(left)}
                />
                <ItemList items={menu.items(left, boxed)} />
            </CremeColumn>
            <CremeColumn className="gap-[32px]">
                <GlazePanel
                    items={menu.itemsById(values.creme_grill_panel_products)}
                    title={values.creme_grill_panel_title}
                />
                <PhotoPair
                    isStaggered
                    items={menu.itemsById(values.creme_grill_photos)}
                />
            </CremeColumn>
            <CremeColumn>
                <SectionTitle
                    intro={values.creme_grill_right_intro}
                    title={menu.title(right)}
                />
                <GroupedItems items={menu.items(right, boxed)} />
                <SideTitleBox
                    items={menu.itemsById(values.creme_grill_box_products)}
                    note={values.creme_grill_box_note}
                    title={values.creme_grill_box_title}
                />
                <Legend isFoot />
            </CremeColumn>
        </CremeSheet>
    );
}
