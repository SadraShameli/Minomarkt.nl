import type { MenuIndex } from '~/scripts/menu-book-tv/menu';

import { MenuLabel } from '~/scripts/menu-book-tv/menu';
import { Legend } from '~/scripts/menu-book-tv/variants/kit';

export function TableFooter({
    menu,
    withLogo = false,
}: {
    menu: MenuIndex;
    withLogo?: boolean;
}) {
    const { business, labels, settings } = menu;
    const details = withLogo
        ? [
              labels.text(MenuLabel.HalalPromise),
              settings.pickupHost,
              business.phone,
          ]
        : [business.addressLine, business.phone];

    return (
        <footer className="mino-tv-table__footer">
            {withLogo && (
                <img
                    alt={labels.text(MenuLabel.LogoAlt)}
                    className="mino-tv-table__footer-logo"
                    src={settings.logo}
                />
            )}
            <Legend />
            <span className="mino-tv-table__footer-details">
                {details.filter((part) => part !== '').join(' · ')}
            </span>
        </footer>
    );
}
