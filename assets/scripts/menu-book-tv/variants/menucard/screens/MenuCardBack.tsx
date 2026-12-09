import type { ReactNode } from 'react';

import type { LayoutScreenProps } from '~/scripts/menu-book-tv/variants/LayoutScreenProps';
import type { MenuCardConfig } from '~/scripts/menu-book-tv/variants/menucard/MenuCardConfig';

import { MenuLabel } from '~/scripts/menu-book-tv/menu';
import {
    OpeningHours,
    CheckIcon,
    DeliveryIcon,
    PhoneIcon,
    PickupIcon,
    PinIcon,
    ItemList,
    Legend,
    PhotoCaption,
    ProductPhoto,
    HalalSeal,
    SectionTitle,
    KitSheet,
} from '~/scripts/menu-book-tv/variants/kit';
import {
    MenuCardList,
    MenuCardText,
} from '~/scripts/menu-book-tv/variants/menucard/MenuCardField';

import { CardSectionView } from './CardSectionView';

interface OrderLine {
    key: string;
    icon: ReactNode;
    title: string;
    note: string;
}

export function MenuCardBack({
    config,
    menu,
}: LayoutScreenProps<MenuCardConfig>) {
    const { business, labels } = menu;
    const [photo = null] = menu.itemsById(config.list(MenuCardList.BackPhoto));
    const extraNote = config.text(MenuCardText.ExtraNote);
    const orderLines: OrderLine[] = [
        {
            key: 'store',
            icon: <PinIcon className="mino-tv-menucard__order-glyph" />,
            title: labels.text(MenuLabel.InStore),
            note: business.locality,
        },
        {
            key: 'pickup',
            icon: <PickupIcon className="mino-tv-menucard__order-glyph" />,
            title: `${labels.text(MenuLabel.PickupVia)} ${menu.settings.pickupHost}`,
            note: config.text(MenuCardText.PickupNote),
        },
        {
            key: 'delivery',
            icon: <DeliveryIcon className="mino-tv-menucard__order-glyph" />,
            title: `${labels.text(MenuLabel.DeliveryVia)} ${menu.settings.deliveryService}`,
            note: config.text(MenuCardText.DeliveryNote),
        },
        {
            key: 'phone',
            icon: <PhoneIcon className="mino-tv-menucard__order-glyph" />,
            title: `${labels.text(MenuLabel.CallNumber)} ${business.phone}`,
            note: business.email,
        },
    ];

    return (
        <KitSheet className="mino-tv-menucard mino-tv-menucard--back">
            <div className="mino-tv-menucard__back-main" data-mino-tv-fit-own>
                {config
                    .sections(menu, MenuCardList.BackCategories)
                    .map((section) => (
                        <CardSectionView
                            describedCategories={config.describedCategories}
                            key={section.category.id}
                            section={section}
                        />
                    ))}
                {config
                    .sections(menu, MenuCardList.BackSplitCategories)
                    .map(({ category, items }) => {
                        const half = Math.ceil(items.length / 2);
                        return (
                            <section
                                className="mino-tv-menucard__section"
                                key={category.id}
                            >
                                <div className="mino-tv-menucard__section-head">
                                    <SectionTitle
                                        nowrap
                                        title={category.name}
                                    />
                                </div>
                                <div className="mino-tv-menucard__split">
                                    <ItemList items={items.slice(0, half)} />
                                    <span
                                        aria-hidden="true"
                                        className="mino-tv-menucard__divider"
                                    />
                                    <ItemList items={items.slice(half)} />
                                </div>
                            </section>
                        );
                    })}
            </div>
            <aside className="mino-tv-menucard__aside" data-mino-tv-fit-own>
                <img
                    alt={labels.text(MenuLabel.LogoAlt)}
                    className="mino-tv-menucard__aside-logo"
                    src={menu.settings.logo}
                />
                <div className="mino-tv-menucard__promise">
                    <HalalSeal className="mino-tv-menucard__promise-seal" />
                    <span className="mino-tv-menucard__stack">
                        <span className="mino-tv-menucard__strong">
                            {config.text(MenuCardText.PromiseTitle)}
                        </span>
                        <span className="mino-tv-menucard__muted">
                            {config.text(MenuCardText.PromiseNote)}
                        </span>
                    </span>
                </div>
                {photo && (
                    <ProductPhoto
                        caption
                        captionStyle={PhotoCaption.Tag}
                        className="mino-tv-menucard__aside-photo"
                        item={photo}
                        rounded
                    />
                )}
                <div className="mino-tv-menucard__block">
                    <span className="mino-tv-menucard__label">
                        {config.text(MenuCardText.OrderTitle)}
                    </span>
                    {orderLines.map((line) => (
                        <div className="mino-tv-menucard__order" key={line.key}>
                            <span className="mino-tv-menucard__order-icon">
                                {line.icon}
                            </span>
                            <span className="mino-tv-menucard__stack">
                                <span className="mino-tv-menucard__strong">
                                    {line.title}
                                </span>
                                {line.note !== '' && (
                                    <span className="mino-tv-menucard__muted">
                                        {line.note}
                                    </span>
                                )}
                            </span>
                        </div>
                    ))}
                </div>
                <OpeningHours business={business} stacked />
                <div className="mino-tv-menucard__block">
                    <span className="mino-tv-menucard__label">
                        {labels.text(MenuLabel.Address)}
                    </span>
                    <span className="mino-tv-menucard__strong">
                        {business.addressLine}
                    </span>
                    <span className="mino-tv-menucard__muted">
                        {[
                            business.locality,
                            config.text(MenuCardText.AddressNote),
                        ]
                            .filter((part) => part !== '')
                            .join(' · ')}
                    </span>
                </div>
                <div className="mino-tv-menucard__block">
                    <span className="mino-tv-menucard__label">
                        {config.text(MenuCardText.CateringTitle)}
                    </span>
                    <span className="mino-tv-menucard__muted">
                        {config.text(MenuCardText.CateringText)}
                    </span>
                </div>
                {extraNote !== '' && (
                    <span className="mino-tv-menucard__extra">
                        <CheckIcon className="mino-tv-menucard__extra-icon" />
                        {extraNote}
                    </span>
                )}
                <div className="mino-tv-menucard__aside-footer">
                    <Legend footer />
                </div>
            </aside>
        </KitSheet>
    );
}
