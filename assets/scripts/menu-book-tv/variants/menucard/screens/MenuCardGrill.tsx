import type { LayoutScreenProps } from '~/scripts/menu-book-tv/variants/LayoutScreenProps';
import type { MenuCardConfig } from '~/scripts/menu-book-tv/variants/menucard/MenuCardConfig';

import {
    FillerPhoto,
    PriceBadge,
    PhotoCaption,
    ProductPhoto,
    HalalSeal,
} from '~/scripts/menu-book-tv/variants/kit';
import {
    MenuCardList,
    MenuCardText,
} from '~/scripts/menu-book-tv/variants/menucard/MenuCardField';

import { CardColumn, CardDivider, CardPage } from './CardPage';
import { CardSectionView } from './CardSectionView';

export function MenuCardGrill({
    config,
    menu,
}: LayoutScreenProps<MenuCardConfig>) {
    const [photo = null] = menu.itemsById(config.list(MenuCardList.GrillPhoto));
    const filler = menu.firstWithImage(
        config.list(MenuCardList.GrillLeftCategories),
        new Set(photo ? [photo.id] : []),
    );
    const column = (field: MenuCardList) =>
        config
            .sections(menu, field)
            .map((section) => (
                <CardSectionView
                    describedCategories={config.describedCategories}
                    key={section.category.id}
                    section={section}
                />
            ));

    return (
        <CardPage
            aside={
                <div className="mino-tv-menucard__halal">
                    <span className="mino-tv-menucard__halal-text">
                        <span className="mino-tv-menucard__label">
                            {config.text(MenuCardText.HalalTitle)}
                        </span>
                        <span className="mino-tv-menucard__muted">
                            {config.text(MenuCardText.HalalNote)}
                        </span>
                    </span>
                    <HalalSeal className="mino-tv-menucard__halal-seal" />
                </div>
            }
            menu={menu}
            title={config.text(MenuCardText.GrillTitle)}
        >
            <CardColumn>
                {column(MenuCardList.GrillLeftCategories)}
                {filler && <FillerPhoto item={filler} />}
            </CardColumn>
            <CardDivider />
            <CardColumn>
                {photo && (
                    <div className="mino-tv-menucard__feature">
                        <ProductPhoto
                            caption
                            captionStyle={PhotoCaption.Tag}
                            className="mino-tv-menucard__feature-photo"
                            item={photo}
                            rounded
                        />
                        <PriceBadge
                            className="mino-tv-menucard__feature-badge"
                            item={photo}
                        />
                    </div>
                )}
                {column(MenuCardList.GrillRightCategories)}
            </CardColumn>
        </CardPage>
    );
}
