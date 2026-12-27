import type { Photo } from '@minomarkt/shared/shapes/catalogue';
import { NuqsAdapter } from 'nuqs/adapters/next/app';
import type { ComponentType, ReactNode } from 'react';

import { readMenuSections } from '~/blocks/menu-book/sections';
import { HeaderAccount } from '~/features/account';
import { CartProvider } from '~/features/cart';
import { CartCount } from '~/features/cart/cart-count';
import { CartMessagesPlace } from '~/features/cart/cart-messages-place';
import { ConsentPlace } from '~/features/consent/consent-place';
import { OrderWindowPlace } from '~/features/dish';
import { EarlyScript } from '~/features/measuring/early-script';
import { VisitorPlace } from '~/features/menu/visitor-place';
import { NewsletterForm } from '~/features/requests';
import { HeaderSearch } from '~/features/search/header-search';

type Piece = ComponentType | null;
type PieceWithScript = ComponentType<{ nonce?: string }> | null;
type Provider = ComponentType<{ children: ReactNode }>;

export interface MenuSection {
    readonly address: string;
    readonly name: string;
    readonly photo: Photo | null;
}

type ReadMenuSections = () => Promise<readonly MenuSection[]>;

interface Slots {
    readonly account: Piece;
    readonly cartCount: Piece;
    readonly consent: PieceWithScript;
    readonly early: PieceWithScript;
    readonly menuSections: null | ReadMenuSections;
    readonly messagesFromCart: Piece;
    readonly newsletterForm: Piece;
    readonly orderWindow: Piece;
    readonly providers: readonly Provider[];
    readonly search: Piece;
}

export const SLOTS: Slots = {
    account: HeaderAccount,
    cartCount: CartCount,
    consent: ConsentPlace,
    early: EarlyScript,
    menuSections: readMenuSections,
    messagesFromCart: CartMessagesPlace,
    newsletterForm: NewsletterForm,
    orderWindow: OrderWindowPlace,
    providers: [NuqsAdapter, VisitorPlace, CartProvider],
    search: HeaderSearch,
};
