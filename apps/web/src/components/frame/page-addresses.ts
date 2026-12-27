export interface PageAddresses {
    readonly contact: string;
    readonly menu: string;
    readonly order: string;
    readonly shop: string | null;
}

export const USUAL_ADDRESSES: PageAddresses = {
    contact: '/contact/',
    menu: '/menu/',
    order: '/producten/',
    shop: '/winkel/',
};

export const PACKAGES_PAGE = '/pakketten/';
