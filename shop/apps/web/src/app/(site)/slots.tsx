import { NuqsAdapter } from 'nuqs/adapters/next/app';
import type { ComponentType, ReactNode } from 'react';

import { CartProvider } from '~/features/cart';
import { ConsentPlace } from '~/features/consent/consent-place';
import { OrderWindowPlace } from '~/features/dish';
import { EarlyScript } from '~/features/measuring/early-script';
import { VisitorPlace } from '~/features/menu/visitor-place';
import { NewsletterForm } from '~/features/requests';

type Piece = ComponentType | null;
type Provider = ComponentType<{ children: ReactNode }>;

export interface MenuSection {
    readonly address: string;
    readonly name: string;
}

type ReadMenuSections = () => Promise<readonly MenuSection[]>;

interface Slots {
    readonly account: Piece;
    readonly cartCount: Piece;
    readonly consent: Piece;
    readonly early: Piece;
    readonly menuSections: null | ReadMenuSections;
    readonly messagesFromCart: Piece;
    readonly newsletterForm: Piece;
    readonly orderWindow: Piece;
    readonly providers: readonly Provider[];
    readonly search: Piece;
}

export const SLOTS: Slots = {
    account: null,
    cartCount: null,
    consent: ConsentPlace,
    early: EarlyScript,
    menuSections: null,
    messagesFromCart: null,
    newsletterForm: NewsletterForm,
    orderWindow: OrderWindowPlace,
    providers: [NuqsAdapter, VisitorPlace, CartProvider],
    search: null,
};
