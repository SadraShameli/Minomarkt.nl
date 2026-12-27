import { DarkPanel, SideTitleBox } from '~/features/menu-designs/kit/boxes';
import {
    ChipList,
    Facts,
    ItemList,
    Legend,
} from '~/features/menu-designs/kit/items/index';
import {
    KnownGroup,
    PIZZA_FACT_GROUPS,
} from '~/features/menu-designs/menu/fact';
import { optionValues } from '~/features/menu-designs/menu/menu-item';
import { word } from '~/features/menu-designs/words';

import { MenuColumn } from './menu-column';
import { TrifoldSheet, type TrifoldSideProps } from './trifold-sheet';

const LETTERS = [
    '[--kit-box-title-size:25px] [--kit-kind-size:25px]',
    '[--kit-item-meta-size:calc(25*var(--kit-unit))] [--kit-side-size:calc(25*var(--kit-unit))]',
    '[&_[data-slot=item-text]]:font-medium',
    '[&_[data-slot=size]]:text-[length:max(var(--kit-letter-min),calc(25*var(--kit-fit-unit)))]',
].join(' ');

const ROOM = [
    '[&_[data-slot=category-groups]]:flex-[1_0_auto] [&_[data-slot=category-groups]]:justify-between',
    '[&_[data-slot=facts]]:gap-x-[12px] [&_[data-slot=facts]]:gap-y-[2px]',
    '[&_[data-slot=facts]]:rounded-[10px] [&_[data-slot=facts]]:px-[12px] [&_[data-slot=facts]]:py-[6px]',
    '[&_[data-slot=item]]:gap-y-0',
].join(' ');

export function TrifoldInside({ layout, menu, values }: TrifoldSideProps) {
    const shared = { excluded: layout.boxedDishes, menu };
    const panelItems = menu.itemsById(values.trifold_middle_panel_products);

    return (
        <TrifoldSheet className={`${LETTERS} ${ROOM}`}>
            <MenuColumn
                {...shared}
                categoryIds={layout.left}
                subtitle={values.trifold_left_eyebrow}
                title={values.trifold_left_title}
            />
            <MenuColumn
                {...shared}
                categoryIds={layout.middle}
                subtitle={values.trifold_middle_eyebrow}
                title={values.trifold_middle_title}
            >
                <div className="mt-auto flex flex-col gap-[6px] pt-[8px]">
                    {panelItems.length > 0 && (
                        <DarkPanel title={values.trifold_middle_panel_title}>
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
                    <Facts
                        facts={menu.facts(
                            values.trifold_left_categories,
                            PIZZA_FACT_GROUPS,
                        )}
                    />
                    <div className="flex items-center justify-between gap-[12px]">
                        <Legend />
                        <span className="text-[length:max(var(--kit-letter-min),calc(22*var(--kit-fit-unit)))] font-semibold text-kit-quiet">
                            {values.trifold_left_note}
                        </span>
                    </div>
                </div>
            </MenuColumn>
            <MenuColumn
                {...shared}
                afterFirst={
                    <SideTitleBox
                        items={menu.itemsById(
                            values.trifold_right_box_products,
                        )}
                        title={values.trifold_right_box_title}
                    />
                }
                categoryIds={layout.right}
                subtitle={values.trifold_right_eyebrow}
                title={values.trifold_right_title}
            />
        </TrifoldSheet>
    );
}
