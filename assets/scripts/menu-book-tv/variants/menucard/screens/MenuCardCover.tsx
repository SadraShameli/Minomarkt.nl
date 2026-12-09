import type { LayoutScreenProps } from '~/scripts/menu-book-tv/variants/LayoutScreenProps';
import type { MenuCardConfig } from '~/scripts/menu-book-tv/variants/menucard/MenuCardConfig';

import { MenuLabel } from '~/scripts/menu-book-tv/menu';
import {
    PriceBadge,
    ProductPhoto,
    HalalSeal,
    KitSheet,
} from '~/scripts/menu-book-tv/variants/kit';
import {
    MenuCardList,
    MenuCardText,
} from '~/scripts/menu-book-tv/variants/menucard/MenuCardField';

export function MenuCardCover({
    config,
    menu,
}: LayoutScreenProps<MenuCardConfig>) {
    const { business } = menu;
    const [photo = null] = menu.itemsById(config.list(MenuCardList.CoverPhoto));
    const hours = business.pickupGroup;

    return (
        <KitSheet className="mino-tv-menucard mino-tv-menucard--cover">
            <header className="mino-tv-menucard__cover-top">
                <img
                    alt={menu.labels.text(MenuLabel.LogoAlt)}
                    className="mino-tv-menucard__cover-logo"
                    src={menu.settings.logo}
                />
                <HalalSeal className="mino-tv-menucard__cover-seal" />
            </header>
            <div className="mino-tv-menucard__cover-heading">
                <h1 className="mino-tv-menucard__cover-title">
                    {config.text(MenuCardText.CoverTitle)}
                </h1>
                <p className="mino-tv-menucard__cover-intro">
                    {config.text(MenuCardText.CoverIntro)}
                </p>
            </div>
            <div className="mino-tv-menucard__cover-visual">
                {photo && (
                    <>
                        <ProductPhoto
                            className="mino-tv-menucard__cover-photo"
                            item={photo}
                            rounded
                        />
                        <PriceBadge
                            className="mino-tv-menucard__cover-badge"
                            item={photo}
                            named
                        />
                    </>
                )}
            </div>
            <footer className="mino-tv-menucard__cover-band">
                <div className="mino-tv-menucard__cover-contact">
                    <span className="mino-tv-menucard__label">
                        {config.text(MenuCardText.CoverServices)}
                    </span>
                    <span className="mino-tv-menucard__cover-address">
                        {[business.streetAndCity, business.locality]
                            .filter((part) => part !== '')
                            .join(' · ')}
                    </span>
                    <span className="mino-tv-menucard__muted">
                        {[
                            business.phone,
                            menu.settings.pickupHost,
                            `${menu.labels.text(MenuLabel.AlsoOrderVia)} ${menu.settings.deliveryService}`,
                        ].join(' · ')}
                    </span>
                </div>
                {hours && (
                    <div className="mino-tv-menucard__cover-hours">
                        {business.rows(hours).map((row) => (
                            <span key={row.days}>
                                {row.days} {row.hours}
                            </span>
                        ))}
                    </div>
                )}
            </footer>
        </KitSheet>
    );
}
