import { ListName } from '@minomarkt/shared/values/measuring';
import type { DepositMode } from '@minomarkt/shared/values/order';
import { useTranslations } from 'next-intl';

import { NamedDrawing } from '~/components/drawings/named-drawing';
import { DrawingName } from '~/components/drawings/names';
import { EntranceEffect } from '~/components/motion/effects';
import { Enter } from '~/components/motion/enter';
import { CategoryCards } from '~/components/page/category-cards';
import { Panel } from '~/components/page/panels';
import { Photo } from '~/components/photo/photo';
import { DishRow, RowTitle, type ShownDish } from '~/features/menu';
import type { SearchCategory } from '~/features/search/search-data';

import { Notice } from './search-notice';

const CATEGORY_PHOTO_SIZES = '(max-width: 599px) 44px, 76px';
const CATEGORIES_TITLE = 'search-categories';
const NEXT_PART = 'mt-[37px] first:mt-0 desktop:mt-18 desktop:first:mt-0';

interface SearchStartProps {
    readonly categories: readonly SearchCategory[];
    readonly depositMode: DepositMode;
    readonly favourites: readonly ShownDish[];
}

export function SearchStart({
    categories,
    depositMode,
    favourites,
}: SearchStartProps) {
    const t = useTranslations('search');

    return (
        <Panel aria-label={t('chooseDish')}>
            <Notice
                drawing={
                    <NamedDrawing
                        className="[&>svg]:h-[90px] [&>svg]:w-auto desktop:[&>svg]:h-[130px]"
                        name={DrawingName.Plate}
                    />
                }
            />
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
