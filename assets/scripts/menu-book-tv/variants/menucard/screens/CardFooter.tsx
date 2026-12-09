import type { MenuIndex } from '~/scripts/menu-book-tv/menu';

import { MenuLabel } from '~/scripts/menu-book-tv/menu';
import { Legend } from '~/scripts/menu-book-tv/variants/kit';

export function CardFooter({ menu }: { menu: MenuIndex }) {
    return (
        <footer className="mino-tv-menucard__footer">
            <Legend footer />
            <span className="mino-tv-menucard__footer-brand">
                <img
                    alt={menu.labels.text(MenuLabel.LogoAlt)}
                    className="mino-tv-menucard__footer-logo"
                    src={menu.settings.logo}
                />
                <span className="mino-tv-menucard__footer-text">
                    {[
                        menu.labels.text(MenuLabel.HalalPromise),
                        menu.business.phone,
                        menu.settings.pickupHost,
                    ]
                        .filter((part) => part !== '')
                        .join(' · ')}
                </span>
            </span>
        </footer>
    );
}
