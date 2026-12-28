import { getLocale } from 'next-intl/server';

import { PartMessages } from '~/components/part-messages';
import { cardCategories, MenuCard } from '~/features/menu/card';
import { readMenu } from '~/server/shop';
import { anchorsOf } from '~/views/anchors';
import { answerOrNull } from '~/views/parts/shop-answer';
import { BlockPlace, type BlockProps } from '~/views/types';

import { menuSettings } from './menu-settings';

const USUAL_ANCHOR = 'menukaart';

export async function MenuBook({ block, page, place }: BlockProps) {
    const menu = answerOrNull(await readMenu());
    if (menu === null) {
        return null;
    }
    const anchor =
        place === BlockPlace.Whole ? anchorsOf(page).get(block.id) : undefined;

    const categories = cardCategories(
        menu,
        menuSettings(block),
        await getLocale(),
    );

    return (
        <PartMessages parts={['menu']}>
            <MenuCard anchor={anchor ?? USUAL_ANCHOR} categories={categories} />
        </PartMessages>
    );
}
