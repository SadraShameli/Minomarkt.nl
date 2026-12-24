import type { GrillMenuConfig } from '~/scripts/menu-book-tv/variants/grillmenu/GrillMenuConfig';
import type { LayoutScreenProps } from '~/scripts/menu-book-tv/variants/LayoutScreenProps';

import { MenuLabel, PIZZA_FACT_GROUPS } from '~/scripts/menu-book-tv/menu';
import { balanceColumns } from '~/scripts/menu-book-tv/variants/grillmenu/balanceColumns';
import {
    GrillMenuList,
    GrillMenuText,
} from '~/scripts/menu-book-tv/variants/grillmenu/GrillMenuField';
import {
    ProductPhoto,
    FactValues,
    HalalSeal,
    KitSheet,
} from '~/scripts/menu-book-tv/variants/kit';

import { FrontSection } from './FrontSection';

export function GrillMenuFront({
    config,
    menu,
}: LayoutScreenProps<GrillMenuConfig>) {
    const { business } = menu;
    const categoryIds = config.list(GrillMenuList.FrontCategories);
    const sections = menu
        .categoriesById(categoryIds)
        .map((category) => ({ category, items: menu.items([category.id]) }))
        .filter((section) => section.items.length > 0);
    const [photo = null] = menu.itemsById(
        config.list(GrillMenuList.FrontPhoto),
    );
    const facts = menu.facts(categoryIds, PIZZA_FACT_GROUPS);
    const [specials, ...rest] = sections;
    const columns = balanceColumns(rest, photo !== null);
    const title =
        config.text(GrillMenuText.FrontTitle) || menu.title(categoryIds);

    return (
        <KitSheet className="mino-tv-grillmenu">
            <header className="mino-tv-grillmenu__head">
                <img
                    alt={menu.labels.text(MenuLabel.LogoAlt)}
                    className="mino-tv-grillmenu__logo"
                    src={menu.settings.logo}
                />
                <div className="mino-tv-grillmenu__heading">
                    <span className="mino-tv-grillmenu__eyebrow">
                        {config.text(GrillMenuText.FrontEyebrow)}
                    </span>
                    <h1
                        className="mino-tv-grillmenu__title"
                        data-mino-tv-fit-title
                    >
                        {title}
                    </h1>
                    <span className="mino-tv-grillmenu__intro">
                        {config.text(GrillMenuText.FrontIntro)}
                    </span>
                </div>
                <HalalSeal className="mino-tv-grillmenu__seal" />
            </header>
            <div className="mino-tv-grillmenu__body" data-mino-tv-fit-own>
                {specials && <FrontSection raised section={specials} />}
                <div className="mino-tv-grillmenu__flow">
                    {columns.map((column, index) => (
                        <div
                            className="mino-tv-grillmenu__flow-column"
                            key={index}
                        >
                            {column.map((section) => (
                                <FrontSection
                                    key={section.category.id}
                                    section={section}
                                />
                            ))}
                            {photo && index === columns.length - 1 && (
                                <ProductPhoto
                                    className="mino-tv-grillmenu__flow-photo"
                                    item={photo}
                                    rounded
                                />
                            )}
                        </div>
                    ))}
                </div>
            </div>
            <footer className="mino-tv-grillmenu__footer">
                {facts.length > 0 && (
                    <div className="mino-tv-grillmenu__facts">
                        {facts.map((fact) => (
                            <div
                                className="mino-tv-grillmenu__fact"
                                key={fact.label}
                            >
                                <span className="mino-tv-grillmenu__label">
                                    {fact.label}
                                </span>
                                <span className="mino-tv-grillmenu__fact-value">
                                    <FactValues values={fact.values} />
                                </span>
                            </div>
                        ))}
                    </div>
                )}
                <div className="mino-tv-grillmenu__line">
                    <span>
                        {business.addressLine} ·{' '}
                        <strong className="mino-tv-grillmenu__strong">
                            {business.phone}
                        </strong>{' '}
                        · {menu.settings.pickupHost} ·{' '}
                        {menu.labels.text(MenuLabel.AlsoOrderVia)}{' '}
                        {menu.settings.deliveryService}
                    </span>
                </div>
            </footer>
        </KitSheet>
    );
}
