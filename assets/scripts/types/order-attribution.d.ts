declare global {
    interface Window {
        wc_order_attribution?: {
            setOrderTracking?: (isAllowed: boolean) => void;
        };
    }
}

export {};
