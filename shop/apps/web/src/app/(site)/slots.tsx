import type { ComponentType, ReactNode } from 'react';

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
    consent: null,
    early: null,
    menuSections: null,
    messagesFromCart: null,
    newsletterForm: null,
    orderWindow: null,
    providers: [],
    search: null,
};
