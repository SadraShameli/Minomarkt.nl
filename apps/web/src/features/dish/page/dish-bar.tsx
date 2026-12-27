'use client';

import { DepositMode } from '@minomarkt/shared/values/order';

import { PageBar } from '~/components/frame/page-bar';
import { DishPrice } from '~/features/menu';
import { cn } from '~/lib/utils';

import { DishAction, DishOrder, useDishAction } from './direct-order';
import type { PageDish } from './page-dish';

export function DishBar({ dish }: { readonly dish: PageDish }) {
    const isDirect = useDishAction(dish) === DishAction.Direct;

    return (
        <PageBar
            aria-label={dish.name}
            className={cn(
                'items-center gap-3.5 desktop:hidden',
                isDirect ? 'pl-1.5' : 'pl-space-18-22',
            )}
        >
            {!isDirect && (
                <DishPrice
                    className="text-22-24 leading-[1.05] font-extrabold [&_del]:block [&_del]:text-14-15 [&_del]:font-semibold"
                    depositMode={DepositMode.Off}
                    dish={dish}
                />
            )}
            <DishOrder
                buttonClassName="h-size-44-52 px-space-25-30 text-16-18"
                className="gap-2 [--order-room:var(--spacing-space-20-24)] [--stepper-color:var(--color-primary-100)] [--stepper-hover:var(--color-primary-200)] [--stepper-size:var(--spacing-size-44-52)] max-[380px]:gap-1.5 max-[380px]:[--order-room:14px] max-[380px]:[--stepper-number:28px] [&_[type=submit]]:text-16-18 max-[380px]:[&_[type=submit]]:gap-[7px] max-[380px]:[&_[type=submit]]:text-[16px]"
                dish={dish}
                showsTotal
            />
        </PageBar>
    );
}
