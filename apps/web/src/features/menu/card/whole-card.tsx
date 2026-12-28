'use client';

import { NuqsAdapter } from 'nuqs/adapters/next/app';

import { MenuNowPlace } from '~/features/menu/menu-now';

import { MenuCard, type MenuCardProps } from './menu-card';

export function WholeCard(card: MenuCardProps) {
    return (
        <NuqsAdapter>
            <MenuNowPlace>
                <MenuCard {...card} />
            </MenuNowPlace>
        </NuqsAdapter>
    );
}
