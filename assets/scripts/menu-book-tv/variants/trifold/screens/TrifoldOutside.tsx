import type { LayoutScreenProps } from '~/scripts/menu-book-tv/variants/LayoutScreenProps';
import type { InsideLayout } from '~/scripts/menu-book-tv/variants/trifold/InsideLayout';
import type { TrifoldConfig } from '~/scripts/menu-book-tv/variants/trifold/TrifoldConfig';

import { MenuLabel } from '~/scripts/menu-book-tv/menu';
import {
    DrinksBox,
    OpeningHours,
    StarIcon,
    PhotoFrame,
    QrCode,
    HalalSeal,
    KitSheet,
} from '~/scripts/menu-book-tv/variants/kit';
import { TrifoldText } from '~/scripts/menu-book-tv/variants/trifold/TrifoldField';

import { ContactList } from './ContactList';
import { InsideColumn } from './InsideColumn';

const STAR_COUNT = 5;

export function TrifoldOutside({
    config,
    layout,
    menu,
}: LayoutScreenProps<TrifoldConfig> & { layout: InsideLayout }) {
    const { business } = menu;
    const rating = config.text(TrifoldText.QrRating);

    return (
        <KitSheet className="mino-tv-trifold">
            <InsideColumn
                {...layout.flap}
                excluded={config.boxedProducts}
                subtitle={config.text(TrifoldText.FlapEyebrow)}
                menu={menu}
                title={config.text(TrifoldText.FlapTitle)}
            />

            <section
                className="mino-tv-trifold__panel mino-tv-trifold__panel--order"
                data-mino-tv-fit-own
            >
                <div className="mino-tv-trifold__order-head">
                    <div className="mino-tv-trifold__heading">
                        <h2 className="mino-tv-trifold__title">
                            {config.text(TrifoldText.OrderTitle)}
                        </h2>
                    </div>
                    <HalalSeal className="mino-tv-trifold__seal" />
                </div>
                <ContactList business={business} config={config} menu={menu} />
                {business.deliveryUrl !== '' && (
                    <div className="mino-tv-trifold__qr-card">
                        <span className="mino-tv-trifold__qr">
                            <QrCode url={business.deliveryUrl} />
                        </span>
                        <span className="mino-tv-trifold__qr-text">
                            <span className="mino-tv-trifold__label">
                                {config.text(TrifoldText.QrLabel)}
                            </span>
                            <span className="mino-tv-trifold__qr-title">
                                {config.text(TrifoldText.QrTitle)}
                            </span>
                            {rating !== '' && (
                                <span className="mino-tv-trifold__qr-rating">
                                    <span className="mino-tv-trifold__stars">
                                        {Array.from(
                                            { length: STAR_COUNT },
                                            (_, index) => (
                                                <StarIcon
                                                    className="mino-tv-trifold__star"
                                                    key={index}
                                                />
                                            ),
                                        )}
                                    </span>
                                    {rating}
                                </span>
                            )}
                            {config.text(TrifoldText.QrNote) !== '' && (
                                <span className="mino-tv-trifold__qr-note">
                                    {config.text(TrifoldText.QrNote)}
                                </span>
                            )}
                        </span>
                    </div>
                )}
                <OpeningHours business={business} />
                {layout.shortLists.map((id) => (
                    <DrinksBox
                        className="mino-tv-trifold__drinks"
                        items={menu.items([id], config.boxedProducts)}
                        key={id}
                        title={menu.firstName([id])}
                    />
                ))}
            </section>

            <section className="mino-tv-trifold__panel mino-tv-trifold__panel--cover">
                <img
                    alt={menu.labels.text(MenuLabel.LogoAlt)}
                    className="mino-tv-trifold__logo"
                    src={menu.settings.logo}
                />
                <h1 className="mino-tv-trifold__cover-title">
                    {config.text(TrifoldText.CoverTitle)}{' '}
                    <span className="mino-tv-trifold__cover-accent">
                        {config.text(TrifoldText.CoverAccent)}
                    </span>
                </h1>
                <p className="mino-tv-trifold__cover-intro">
                    {config.text(TrifoldText.CoverIntro)}
                </p>
                <PhotoFrame
                    alt={business.locality}
                    className="mino-tv-trifold__store"
                    image={business.storePhoto}
                    rounded
                />
                <div className="mino-tv-trifold__tagline">
                    <p className="mino-tv-trifold__tagline-text">
                        {config.text(TrifoldText.CoverTagline)}
                    </p>
                </div>
            </section>
        </KitSheet>
    );
}
