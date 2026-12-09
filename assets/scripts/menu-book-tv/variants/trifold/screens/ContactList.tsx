import type { ReactNode } from 'react';

import type { Business, MenuIndex } from '~/scripts/menu-book-tv/menu';
import type { TrifoldConfig } from '~/scripts/menu-book-tv/variants/trifold/TrifoldConfig';

import { MenuLabel } from '~/scripts/menu-book-tv/menu';
import {
    PhoneIcon,
    PickupIcon,
    PinIcon,
} from '~/scripts/menu-book-tv/variants/kit';
import { TrifoldText } from '~/scripts/menu-book-tv/variants/trifold/TrifoldField';

interface ContactLine {
    key: string;
    icon: ReactNode;
    label: string;
    value: string;
    note: string;
}

export function ContactList({
    business,
    config,
    menu,
}: {
    business: Business;
    config: TrifoldConfig;
    menu: MenuIndex;
}) {
    const lines: ContactLine[] = [
        {
            key: 'address',
            icon: <PinIcon className="mino-tv-trifold__contact-glyph" />,
            label: menu.labels.text(MenuLabel.PickupOrVisit),
            value: business.addressLine,
            note: [business.locality, config.text(TrifoldText.AddressNote)]
                .filter((part) => part !== '')
                .join(' · '),
        },
        {
            key: 'phone',
            icon: <PhoneIcon className="mino-tv-trifold__contact-glyph" />,
            label: menu.labels.text(MenuLabel.Call),
            value: business.phone,
            note: '',
        },
        {
            key: 'online',
            icon: <PickupIcon className="mino-tv-trifold__contact-glyph" />,
            label: menu.labels.text(MenuLabel.OrderOnline),
            value: menu.settings.pickupHost,
            note: business.email,
        },
    ].filter((line) => line.value !== '');

    return (
        <ul className="mino-tv-trifold__contact">
            {lines.map((line) => (
                <li className="mino-tv-trifold__contact-item" key={line.key}>
                    <span className="mino-tv-trifold__contact-icon">
                        {line.icon}
                    </span>
                    <span className="mino-tv-trifold__contact-text">
                        <span className="mino-tv-trifold__label">
                            {line.label}
                        </span>
                        <span className="mino-tv-trifold__contact-value">
                            {line.value}
                        </span>
                        {line.note !== '' && (
                            <span className="mino-tv-trifold__contact-note">
                                {line.note}
                            </span>
                        )}
                    </span>
                </li>
            ))}
        </ul>
    );
}
