import type { GrillMenuConfig } from '~/scripts/menu-book-tv/variants/grillmenu/GrillMenuConfig';
import type { LayoutScreenProps } from '~/scripts/menu-book-tv/variants/LayoutScreenProps';

import { MenuItem, MenuLabel } from '~/scripts/menu-book-tv/menu';
import {
    BACK_COLUMNS,
    GrillMenuList,
    GrillMenuText,
} from '~/scripts/menu-book-tv/variants/grillmenu/GrillMenuField';
import {
    PriceBadge,
    OpeningHours,
    PhotoCaption,
    ItemList,
    Legend,
    ProductPhoto,
    HalalSeal,
    SectionTitle,
    KitSheet,
    SizeHeader,
} from '~/scripts/menu-book-tv/variants/kit';

function BackSection({
    items,
    title,
}: {
    items: readonly MenuItem[];
    title: string;
}) {
    return (
        <section className="mino-tv-grillmenu__back-section">
            <SectionTitle rule title={title} />
            {MenuItem.sizeGroups(items).map((group) => (
                <div key={group.columns.join('|')}>
                    {group.columns.length > 0 && (
                        <SizeHeader columns={group.columns} ruled />
                    )}
                    <ItemList columns={group.columns} items={group.items} />
                </div>
            ))}
        </section>
    );
}

export function GrillMenuBack({
    config,
    menu,
}: LayoutScreenProps<GrillMenuConfig>) {
    const { business } = menu;
    const [photo = null] = menu.itemsById(config.list(GrillMenuList.BackPhoto));
    const shown = new Set(photo ? [photo.id] : []);

    return (
        <KitSheet className="mino-tv-grillmenu">
            <div className="mino-tv-grillmenu__columns">
                {BACK_COLUMNS.map((field, index) => {
                    const featured =
                        index === BACK_COLUMNS.length - 1 && photo !== null;
                    const filler = featured
                        ? null
                        : menu.firstWithImage(config.list(field), shown);
                    if (filler) {
                        shown.add(filler.id);
                    }
                    return (
                        <div
                            className="mino-tv-grillmenu__column"
                            data-mino-tv-fit-own
                            key={field}
                        >
                            {menu
                                .categoriesById(config.list(field))
                                .map((category) => {
                                    const items = menu.items([category.id]);
                                    if (items.length === 0) {
                                        return null;
                                    }
                                    return (
                                        <BackSection
                                            items={items}
                                            key={category.id}
                                            title={category.name}
                                        />
                                    );
                                })}
                            {filler && (
                                <div className="mino-tv-grillmenu__filler">
                                    <ProductPhoto
                                        caption
                                        captionStyle={PhotoCaption.Tag}
                                        className="mino-tv-grillmenu__filler-photo"
                                        item={filler}
                                        rounded
                                    />
                                </div>
                            )}
                            {featured && photo && (
                                <figure className="mino-tv-grillmenu__feature">
                                    <ProductPhoto
                                        className="mino-tv-grillmenu__feature-photo"
                                        item={photo}
                                        rounded
                                    />
                                    <figcaption className="mino-tv-grillmenu__feature-caption">
                                        {photo.title}
                                    </figcaption>
                                    <PriceBadge
                                        className="mino-tv-grillmenu__badge"
                                        item={photo}
                                    />
                                </figure>
                            )}
                        </div>
                    );
                })}
            </div>
            <footer className="mino-tv-grillmenu__back-footer">
                <div className="mino-tv-grillmenu__brand">
                    <span className="mino-tv-grillmenu__brand-marks">
                        <img
                            alt={menu.labels.text(MenuLabel.LogoAlt)}
                            className="mino-tv-grillmenu__brand-logo"
                            src={menu.settings.logo}
                        />
                        <HalalSeal className="mino-tv-grillmenu__brand-seal" />
                    </span>
                    <span className="mino-tv-grillmenu__strong">
                        {business.name}
                    </span>
                    <span className="mino-tv-grillmenu__muted">
                        {business.addressLine}
                    </span>
                    <span className="mino-tv-grillmenu__muted">
                        {business.locality}
                    </span>
                </div>
                <div className="mino-tv-grillmenu__order">
                    <span className="mino-tv-grillmenu__label">
                        {menu.labels.text(MenuLabel.OrderAndPickup)}
                    </span>
                    <span className="mino-tv-grillmenu__phone">
                        {business.phone}
                    </span>
                    <span className="mino-tv-grillmenu__strong">
                        {menu.settings.pickupHost}
                    </span>
                    <span className="mino-tv-grillmenu__muted">
                        {menu.labels.text(MenuLabel.OrderViaDelivery)}{' '}
                        {menu.settings.deliveryService}
                    </span>
                </div>
                <OpeningHours business={business} stacked />
                <div className="mino-tv-grillmenu__line mino-tv-grillmenu__line--full">
                    <span className="mino-tv-grillmenu__tagline">
                        {config.text(GrillMenuText.Tagline)}
                        <Legend />
                    </span>
                </div>
            </footer>
        </KitSheet>
    );
}
