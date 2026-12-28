'use client';

import { NuqsAdapter } from 'nuqs/adapters/next/app';

import { MenuCard, type MenuCardProps } from './menu-card';

export function WholeCard(card: MenuCardProps) {
    return (
        <NuqsAdapter>
            <MenuCard {...card} />
        </NuqsAdapter>
    );
}
