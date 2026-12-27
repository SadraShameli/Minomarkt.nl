import { DarkPanel } from '~/features/menu-designs/kit/boxes';
import { Facts, ItemList, Legend, SizeHeader } from '~/features/menu-designs/kit/items/index';
import { DishPhoto, FillingPhoto } from '~/features/menu-designs/kit/photos';
import { PIZZA_FACT_GROUPS } from '~/features/menu-designs/menu/fact';
import { sizeColumns } from '~/features/menu-designs/menu/menu-item';
import { CremeBody, CremeColumn, CremeSheet } from './creme-sheet';
import type { ScreenProps } from './placement';

export function SpecialPizzaScreen({
    boxed,
    source: { menu, values },
    title,
}: ScreenProps) {
    const main = values.creme_special_categories;
    const panel = values.creme_special_panel_categories;
    const items = menu.items(main, boxed);
    const panelItems = menu.items(panel, boxed);
    const columns = sizeColumns(items);
    const photo = menu.firstWithImage(main);
    const filling = menu.firstWithImage(
        main,
        new Set(photo === null ? [] : [photo.id]),
    );

    return (
        <CremeSheet
            body={CremeBody.Feature}
            business={menu.business}
            eyebrow={values.creme_special_eyebrow}
            photo={photo}
            title={title}
        >
            <CremeColumn>
                <SizeHeader columns={columns}>
                    <Legend />
                </SizeHeader>
                <ItemList
                    columns={columns}
                    fillsColumn
                    isLarge
                    items={items}
                />
            </CremeColumn>
            <CremeColumn className="gap-[24px]">
                {panelItems.length > 0 ? (
                    <DarkPanel
                        intro={values.creme_special_panel_intro}
                        photo={
                            <DishPhoto
                                className="size-[148px]"
                                isRound
                                item={menu.firstWithImage(panel)}
                            />
                        }
                        title={menu.title(panel)}
                    >
                        <ItemList items={panelItems} />
                    </DarkPanel>
                ) : (
                    <FillingPhoto item={filling} />
                )}
                <Facts
                    facts={menu.facts(
                        [...main, ...values.creme_classic_categories],
                        PIZZA_FACT_GROUPS,
                    )}
                />
            </CremeColumn>
        </CremeSheet>
    );
}
