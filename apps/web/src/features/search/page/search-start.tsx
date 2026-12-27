import type { DishCard } from '@minomarkt/shared/shapes/catalogue';
import { ListName } from '@minomarkt/shared/shapes/measuring';
import type { DepositMode } from '@minomarkt/shared/values/order';
import { useTranslations } from 'next-intl';

import { NamedDrawing } from '~/components/drawings/named-drawing';
import { DrawingName } from '~/components/drawings/names';
import { EntranceEffect } from '~/components/motion/effects';
import { Enter } from '~/components/motion/enter';
import { CategoryCards } from '~/components/page/category-cards';
import { Panel } from '~/components/page/panels';
import { Photo } from '~/components/photo/photo';
import { DishRow, RowTitle } from '~/features/menu';
import type { SearchCategory } from '~/features/search/search-data';
import { unbroken } from '~/lib/unbroken';

const CATEGORY_PHOTO_SIZES = '(max-width: 599px) 44px, 76px';
const CATEGORIES_TITLE = 'search-categories';
const NEXT_PART = 'mt-[37px] first:mt-0 desktop:mt-18 desktop:first:mt-0';

export interface SearchNotice {
    readonly text?: string;
    readonly title: string;
}

interface SearchStartProps {
    readonly categories: readonly SearchCategory[];
    readonly depositMode: DepositMode;
    readonly favourites: readonly DishCard[];
    readonly notice: SearchNotice | null;
}

function Notice({ text, title }: SearchNotice) {
    return (
        <Enter
            className="mb-[33px] grid justify-items-center text-center desktop:mb-16"
            data-drawing-area=""
            effect={EntranceEffect.Rise}
        >
            <NamedDrawing
                className="[&>svg]:h-[90px] [&>svg]:w-auto desktop:[&>svg]:h-[130px]"
                name={DrawingName.Plate}
            />
            <h2 className="mt-space-20-24 text-[calc(clamp(34px,4vw,56px)*var(--title-scale))] leading-none font-extrabold tracking-[-0.03em] text-balance">
                {unbroken(title)}
            </h2>
            {text !== undefined && (
                <p className="mt-space-12-14 max-w-[34em] text-balance">
                    {unbroken(text)}
                </p>
            )}
        </Enter>
    );
}

export function SearchStart({
    categories,
    depositMode,
    favourites,
    notice,
}: SearchStartProps) {
    const t = useTranslations('search');

    return (
        <Panel aria-label={t('chooseDish')}>
            {notice !== null && <Notice {...notice} />}
            <div>
                {favourites.length > 0 && (
                    <div className={NEXT_PART}>
                        <DishRow
                            depositMode={depositMode}
                            dishes={favourites}
                            listName={ListName.ProductSelection}
                            title={t('favourites')}
                        />
                    </div>
                )}
                {categories.length > 0 && (
                    <div className={NEXT_PART}>
                        <div
                            className="mb-5 desktop:mb-8"
                            id={CATEGORIES_TITLE}
                        >
                            <RowTitle>{t('categories')}</RowTitle>
                        </div>
                        <CategoryCards
                            cards={categories.map(
                                ({ count, name, photo, url }) => ({
                                    count,
                                    photo: photo && (
                                        <Photo
                                            boxShape={1}
                                            photo={{
                                                ...photo,
                                                alternativeText: '',
                                            }}
                                            sizes={CATEGORY_PHOTO_SIZES}
                                        />
                                    ),
                                    title: name,
                                    url,
                                }),
                            )}
                            item={
                                <Enter
                                    effect={EntranceEffect.Rise}
                                    render={<li />}
                                />
                            }
                            labelledBy={CATEGORIES_TITLE}
                        />
                    </div>
                )}
            </div>
        </Panel>
    );
}
