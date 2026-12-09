declare global {
    interface ComplianzCategoryDetail {
        category: string | null;
    }

    interface DocumentEventMap {
        cmplz_enable_category: CustomEvent<ComplianzCategoryDetail>;
    }

    interface Window {
        cmplz_has_consent?: (category: string) => boolean;
    }
}

export {};
