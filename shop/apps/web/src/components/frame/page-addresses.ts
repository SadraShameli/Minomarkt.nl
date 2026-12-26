export interface PageAddresses {
    readonly contact: string;
    readonly menu: string;
    readonly shop: string | null;
}

export const USUAL_ADDRESSES: PageAddresses = {
    contact: '/contact/',
    menu: '/menu/',
    shop: '/winkel/',
};
