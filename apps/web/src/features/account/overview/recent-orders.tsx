import { EntranceEffect } from '~/components/motion/effects';
import { Enter } from '~/components/motion/enter';
import { PhotoOpens } from '~/components/motion/photo-opens';
import { SplitTitle } from '~/components/motion/split-title';
import { ArrowLink } from '~/components/page/arrow-link';
import { Parts } from '~/components/page/parts';
import { Photo } from '~/components/photo/photo';
import { ACCOUNT_HEADING } from '~/features/account/frame/account-looks';
import { OrderTitle } from '~/features/account/frame/order-title';
import {
    accountAddress,
    AccountSection,
    orderAddress,
} from '~/features/account/frame/sections';
import { OrderAction } from '~/features/account/orders/order-action';
import { Link } from '~/lib/i18n/navigation';
import { cn } from '~/lib/utils';

import type { ShownOverview } from './shown-overview';

const MOST_PHOTOS = 2;
const PHOTO_SIZES = '(max-width: 50em) 66px, (max-width: 73.75em) 130px, 210px';

const ORDER =
    'relative grid grid-cols-[66px_minmax(0,1fr)] grid-rows-[auto_auto_1fr] gap-x-space-14-16 rounded-[24px] bg-primary-100 py-3 pe-4 ps-3 has-[h3_a:focus-visible]:outline-3 has-[h3_a:focus-visible]:outline-offset-3 has-[h3_a:focus-visible]:outline-primary-700 desktop:grid-cols-[260px_minmax(0,1fr)] desktop:gap-x-6 desktop:rounded-[32px] desktop:py-4 desktop:pe-6 desktop:ps-4 min-[1181px]:flex min-[1181px]:flex-col min-[1181px]:px-7 min-[1181px]:pt-3.5 min-[1181px]:pb-7';

const PHOTOS =
    'col-start-1 row-span-3 row-start-1 grid content-start gap-2 desktop:grid-cols-2 desktop:self-center min-[1181px]:-mx-3.5 min-[1181px]:mb-[22px] min-[1181px]:self-auto';

const LINK =
    "outline-none after:absolute after:inset-0 after:rounded-[inherit] after:content-['']";

type RecentShown = ShownOverview['recent'][number];

export interface RecentTexts {
    readonly all: string;
    readonly title: string;
}

function RecentOrder({ order }: { readonly order: RecentShown }) {
    const { difference, number, shortDay, state, title, total } = order;
    const photos = order.photos.slice(0, MOST_PHOTOS);

    return (
        <Enter className={ORDER} effect={EntranceEffect.Card} render={<li />}>
            {photos.length > 0 && (
                <div aria-hidden className={PHOTOS}>
                    {photos.map((photo, place) => (
                        <PhotoOpens
                            className="relative block aspect-square overflow-clip [--photo-corner:16px] desktop:[--photo-corner:22px]"
                            key={photo.id}
                            order={place}
                        >
                            <Photo
                                boxShape={1}
                                photo={{ ...photo, alternativeText: '' }}
                                sizes={PHOTO_SIZES}
                            />
                        </PhotoOpens>
                    ))}
                </div>
            )}
            <h3 className="col-start-2 text-[20px] leading-[1.05] font-extrabold tracking-[-0.02em] max-[350px]:text-[17px] desktop:text-[28px]">
                <Link className={LINK} href={orderAddress(number)}>
                    <OrderTitle title={title} />
                </Link>
            </h3>
            <p className="col-start-2 mt-1 mb-space-9-10 text-[15px] desktop:mb-3 desktop:text-[18px] min-[1181px]:mt-2 min-[1181px]:mb-6">
                <Parts parts={[shortDay, state]} />
                {difference !== null && (
                    <strong className="block">{difference}</strong>
                )}
            </p>
            <div className="col-start-2 flex items-center justify-between self-end min-[1181px]:mt-auto min-[1181px]:self-auto">
                <strong className="text-[20px] font-extrabold tracking-[-0.02em] max-[350px]:text-[17px] desktop:text-[28px]">
                    {total}
                </strong>
                <OrderAction
                    className="relative max-[350px]:px-3"
                    isShort
                    order={order}
                />
            </div>
        </Enter>
    );
}

export function RecentOrders({
    orders,
    texts,
}: {
    readonly orders: readonly RecentShown[];
    readonly texts: RecentTexts;
}) {
    return (
        <>
            <SplitTitle
                className={cn(
                    ACCOUNT_HEADING,
                    'mb-4 desktop:mb-11 narrow:mb-8',
                )}
            >
                {texts.title}
            </SplitTitle>
            <ul className="grid gap-[11px] desktop:gap-5 min-[1181px]:grid-cols-3">
                {orders.map((order) => (
                    <RecentOrder key={order.number} order={order} />
                ))}
            </ul>
            <Enter className="mt-4 desktop:mt-7" effect={EntranceEffect.Rise}>
                <ArrowLink
                    link={{
                        title: texts.all,
                        url: accountAddress(AccountSection.Orders),
                    }}
                />
            </Enter>
        </>
    );
}
