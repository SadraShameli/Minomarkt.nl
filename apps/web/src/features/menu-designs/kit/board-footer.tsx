import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';

import type { Business } from '~/features/menu-designs/menu/business';
import { cn } from '~/lib/utils';

import { KitIcon, KitIconName } from './icons';

interface BoardFooterProps {
    readonly business: Business;
    readonly children?: ReactNode;
    readonly className?: string;
}

export function BoardFooter({
    business: { deliveryService, siteHost, streetAndCity },
    children,
    className,
}: BoardFooterProps) {
    const t = useTranslations('menuSheets');
    const ways = [
        { icon: KitIconName.Pin, label: '', value: streetAndCity },
        {
            icon: KitIconName.Pickup,
            label: t('pickup'),
            value: siteHost,
        },
        {
            icon: KitIconName.Delivery,
            label: t('delivery'),
            value: deliveryService,
        },
    ];

    return (
        <footer
            className={cn(
                'border-kit-line text-kit-ink flex h-[112px] flex-none items-center justify-between gap-[32px] bg-primary-950 px-[56px] pt-[34px] pb-[48px] in-data-[screen-theme=dark]:border-t-2',
                className,
            )}
            data-kit-panel
        >
            {ways.map(({ icon, label, value }) => (
                <span className="flex items-center gap-[14px]" key={icon}>
                    <span className="inline-flex size-[44px] items-center justify-center rounded-[50%] bg-primary-900 text-primary-300">
                        <KitIcon className="size-[22px]" name={icon} />
                    </span>
                    {label !== '' && (
                        <span className="text-kit-heading text-[22px] font-bold">
                            {label}
                        </span>
                    )}
                    <span className="text-[24px] font-bold text-white">
                        {value}
                    </span>
                </span>
            ))}
            {children}
        </footer>
    );
}
