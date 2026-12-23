declare global {
    interface ComplianzCategoryDetail {
        category: string | null;
    }

    interface DocumentEventMap {
        cmplz_banner_status: CustomEvent<string>;
        cmplz_enable_category: CustomEvent<ComplianzCategoryDetail>;
        cmplz_manage_consent_container_loaded: CustomEvent;
    }

    interface Window {
        cmplz_get_banner_status?: () => string;
        cmplz_get_cookie?: (name: string) => string;
        cmplz_has_consent?: (category: string) => boolean;
        cmplz_is_speedbot?: () => boolean;
    }
}

export {};
