import { useTranslations } from 'next-intl';

import { Skeleton } from '~/components/ui/skeleton';

import {
    OrderWindowHead,
    OrderWindowLayout,
    OrderWindowTitle,
    WindowSide,
} from './window-layout';

export function WindowSkeleton() {
    const t = useTranslations('common');

    return (
        <OrderWindowLayout
            foot={
                <>
                    <Skeleton className="h-(--stepper-size) w-[calc(2*var(--stepper-size)-8px+var(--stepper-number,52px))] flex-none rounded-pill desktop:w-[calc(2.5*var(--stepper-size))]" />
                    <Skeleton className="h-12 flex-1 rounded-pill desktop:h-size-52-60" />
                </>
            }
            isWaiting
            side={
                <Skeleton className="aspect-square max-h-full w-full rounded-corner-31-36" />
            }
            sideKind={WindowSide.Photo}
        >
            <OrderWindowTitle className="sr-only">
                {t('loading')}
            </OrderWindowTitle>
            <OrderWindowHead
                smallPhoto={<Skeleton className="size-full rounded-[19px]" />}
            >
                <Skeleton className="h-[1.9em] w-full max-w-[340px]" />
            </OrderWindowHead>
            <div aria-hidden className="grid gap-space-12-14">
                <Skeleton className="h-[1em] w-full rounded-[10px]" />
                <Skeleton className="h-[1em] w-full max-w-[62%] rounded-[10px]" />
                <Skeleton className="mt-space-11-12 h-[1em] w-full max-w-[48%] rounded-[10px]" />
            </div>
        </OrderWindowLayout>
    );
}
