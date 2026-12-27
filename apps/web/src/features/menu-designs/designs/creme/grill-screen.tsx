import { DarkPanel, SideTitleBox } from '~/features/menu-designs/kit/boxes';
import {
    ChipList,
    GroupedItems,
    ItemList,
    Legend,
    SectionTitle,
} from '~/features/menu-designs/kit/items/index';
import { KnownGroup } from '~/features/menu-designs/menu/fact';
import { optionValues } from '~/features/menu-designs/menu/menu-item';
import { word } from '~/features/menu-designs/words';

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
    const panelItems = menu.itemsById(values.creme_grill_panel_products);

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
                {panelItems.length > 0 && (
                    <DarkPanel title={values.creme_grill_panel_title}>
                        <ItemList items={panelItems} />
                        <ChipList
                            names={optionValues(
                                panelItems,
                                KnownGroup.Glaze,
                            ).map(({ label }) => label)}
                            title={word('choose_glaze')}
                        />
                    </DarkPanel>
                )}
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
