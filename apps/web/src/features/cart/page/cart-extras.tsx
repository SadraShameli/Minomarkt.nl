'use client';

import type { DishCard } from '@minomarkt/shared/shapes/catalogue';
import { ListName } from '@minomarkt/shared/shapes/measuring';
import type { DepositMode } from '@minomarkt/shared/values/order';
import { useInView } from 'motion/react';
import { useTranslations } from 'next-intl';
import { type Ref, useRef, useState } from 'react';

import type { PageLink } from '~/components/page/arrow-link';
import { Panel, PanelTone } from '~/components/page/panels';
import { DishRow } from '~/features/menu';

interface CartDishesProps {
    readonly depositMode: DepositMode;
    readonly dishes: readonly DishCard[];
    readonly link: PageLink;
}

interface PlacedDishesProps extends CartDishesProps {
    readonly place?: Ref<HTMLElement>;
    readonly title: string;
}

function CartDishes({ place, ...row }: PlacedDishesProps) {
    return (
        row.dishes.length > 0 && (
            <Panel ref={place} tone={PanelTone.Light}>
                <DishRow
                    {...row}
                    linkClassName="mt-3.5 desktop:mt-5"
                    listName={ListName.ProductSelection}
                    trackClassName="short:mt-5 desktop:mt-9"
                />
            </Panel>
        )
    );
}

function SteadyExtras({ dishes, ...row }: CartDishesProps) {
    const t = useTranslations('cart');
    const place = useRef<HTMLElement>(null);
    const isSeen = useInView(place);
    const [shown, setShown] = useState(dishes);

    if (!isSeen && shown !== dishes) {
        setShown(dishes);
    }

    return (
        <CartDishes
            {...row}
            dishes={shown}
            place={place}
            title={t('extras')}
        />
    );
}

export function CartExtras(props: CartDishesProps) {
    return props.dishes.length > 0 && <SteadyExtras {...props} />;
}

export function CartFavourites(props: CartDishesProps) {
    const t = useTranslations('cart');

    return <CartDishes {...props} title={t('favourites')} />;
}
