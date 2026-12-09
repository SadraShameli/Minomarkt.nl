import type { ReactNode } from 'react';

import clsx from 'clsx';

import type { MenuSettings } from '~/scripts/menu-book-tv/types';

import { useLabels, MenuLabel } from '~/scripts/menu-book-tv/menu';
import {
    DeliveryIcon,
    PickupIcon,
    PinIcon,
} from '~/scripts/menu-book-tv/variants/kit/icons/icons';

export function BoardFooter({
    children,
    className,
    settings,
}: {
    children?: ReactNode;
    className?: string;
    settings: MenuSettings;
}) {
    const labels = useLabels();
    return (
        <footer className={clsx('mino-tv-board-footer', className)}>
            <span className="mino-tv-board-footer__item">
                <span className="mino-tv-board-footer__icon">
                    <PinIcon className="mino-tv-board-footer__glyph" />
                </span>
                <span className="mino-tv-board-footer__value">
                    {settings.address}
                </span>
            </span>
            <span className="mino-tv-board-footer__item">
                <span className="mino-tv-board-footer__icon">
                    <PickupIcon className="mino-tv-board-footer__glyph" />
                </span>
                <span className="mino-tv-board-footer__label">
                    {labels.text(MenuLabel.Pickup)}
                </span>
                <span className="mino-tv-board-footer__value">
                    {settings.pickupHost}
                </span>
            </span>
            <span className="mino-tv-board-footer__item">
                <span className="mino-tv-board-footer__icon">
                    <DeliveryIcon className="mino-tv-board-footer__glyph" />
                </span>
                <span className="mino-tv-board-footer__label">
                    {labels.text(MenuLabel.Delivery)}
                </span>
                <span className="mino-tv-board-footer__value">
                    {settings.deliveryService}
                </span>
            </span>
            {children}
        </footer>
    );
}
