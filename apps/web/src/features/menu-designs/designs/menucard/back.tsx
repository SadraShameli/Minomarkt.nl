import type { ReactNode } from 'react';

import { HalalSeal } from '~/features/menu-designs/kit/halal-seal';
import { KitIcon, KitIconName } from '~/features/menu-designs/kit/icons';
import { Legend } from '~/features/menu-designs/kit/items/index';
import { OpeningHours } from '~/features/menu-designs/kit/opening-hours';
import {
    CaptionPlace,
    DishPhoto,
    ShopLogo,
} from '~/features/menu-designs/kit/photos';
import { Sheet } from '~/features/menu-designs/kit/sheet';
import { sectionsOf } from '~/features/menu-designs/menu/sections';
import { withDots, word } from '~/features/menu-designs/words';
import { cn } from '~/lib/utils';

import { CardSections, SplitSections } from './card-section';
import { CARD, LABEL, QUIET, STRONG } from './looks';
import type { CardSource } from './source';

function Block({
    children,
    title,
}: {
    readonly children: ReactNode;
    readonly title: string;
}) {
    return (
        <div className="flex flex-col gap-[10px]">
            <span className={LABEL}>{title}</span>
            {children}
        </div>
    );
}

function TwoLines({
    note,
    title,
}: {
    readonly note: string;
    readonly title: string;
}) {
    return (
        <span className="flex min-w-0 flex-col gap-[2px]">
            <span className={STRONG}>{title}</span>
            {note !== '' && <span className={QUIET}>{note}</span>}
        </span>
    );
}

function WaysToOrder({ menu: { business }, values }: CardSource) {
    const ways = [
        {
            icon: KitIconName.Pin,
            note: business.locality,
            title: word('in_store'),
        },
        {
            icon: KitIconName.Pickup,
            note: values.menucard_pickup_note,
            title: `${word('pickup_via')} ${business.siteHost}`,
        },
        {
            icon: KitIconName.Delivery,
            note: values.menucard_delivery_note,
            title: `${word('delivery_via')} ${business.deliveryService}`,
        },
        {
            icon: KitIconName.Phone,
            note: business.email,
            title: `${word('call_number')} ${business.phone}`,
        },
    ];

    return ways.map(({ icon, note, title }) => (
        <div className="flex items-start gap-[10px]" key={icon}>
            <span className="mt-px inline-flex text-kit-heading">
                <KitIcon className="size-[16px]" name={icon} />
            </span>
            <TwoLines note={note} title={title} />
        </div>
    ));
}

function BackAside({ menu, values }: CardSource) {
    const { business } = menu;
    const [dish] = menu.itemsById(values.menucard_back_photo);

    return (
        <aside
            className="flex flex-[0_0_262px] flex-col gap-[calc(22px*var(--kit-fit,1))] overflow-hidden bg-kit-panel pt-[42px] pr-[40px] pb-[40px] pl-[26px] text-kit-ink [--kit-scale:0.45]"
            data-fit-own
            data-kit-panel
        >
            <ShopLogo business={business} className="block h-auto w-[156px]" />
            <div className="flex items-center gap-[12px]">
                <HalalSeal className="size-[52px]" />
                <TwoLines
                    note={values.menucard_promise_note}
                    title={values.menucard_promise_title}
                />
            </div>
            {dish && (
                <DishPhoto
                    captionPlace={CaptionPlace.Inside}
                    className="h-[calc(150px*var(--kit-fit,1))] w-full flex-none [--kit-photo-tilt:-3deg]"
                    hasName
                    item={dish}
                />
            )}
            <Block title={values.menucard_order_title}>
                <WaysToOrder menu={menu} values={values} />
            </Block>
            <OpeningHours groups={business.openingGroups} isStacked />
            <Block title={word('address')}>
                <span className={STRONG}>{business.addressLine}</span>
                <span className={QUIET}>
                    {withDots([
                        business.locality,
                        values.menucard_address_note,
                    ])}
                </span>
            </Block>
            <Block title={values.menucard_catering_title}>
                <span className={QUIET}>{values.menucard_catering_text}</span>
            </Block>
            {values.menucard_extra_note !== '' && (
                <span className="flex items-center gap-[8px] text-[12px] font-semibold">
                    <KitIcon
                        className="size-[16px] text-kit-heading"
                        name={KitIconName.Check}
                    />
                    {values.menucard_extra_note}
                </span>
            )}
            <div className="mt-auto flex items-end justify-between gap-[12px] border-t border-kit-line pt-[10px]">
                <Legend isFoot />
            </div>
        </aside>
    );
}

export function Back({ menu, values }: CardSource) {
    return (
        <Sheet className={CARD}>
            <div
                className={cn(
                    'flex min-w-0 flex-[1_1_0%] flex-col gap-[calc(28px*var(--kit-fit,1))] overflow-hidden pt-[42px] pr-[26px] pb-[40px] pl-[40px]',
                    '[--kit-item-meta-size:11.4px] [--kit-item-padding:3.8px] [--kit-item-size:12px] [--kit-scale:0.47]',
                )}
                data-fit-own
            >
                <CardSections
                    describedCategories={values.menucard_described_categories}
                    sections={sectionsOf(menu, values.menucard_back_categories)}
                />
                <SplitSections
                    sections={sectionsOf(
                        menu,
                        values.menucard_back_split_categories,
                    )}
                />
            </div>
            <BackAside menu={menu} values={values} />
        </Sheet>
    );
}
