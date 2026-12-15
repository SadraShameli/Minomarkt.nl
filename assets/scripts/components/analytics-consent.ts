declare global {
    interface Window {
        gtag?: (
            command: 'consent',
            action: 'update',
            state: Record<string, 'granted' | 'denied'>,
        ) => void;
    }
}

let lastConsent = '';

function syncConsent(): void {
    if (!window.cmplz_has_consent || !window.gtag) return;

    const analytics = window.cmplz_has_consent('statistics')
        ? 'granted'
        : 'denied';
    const marketing = window.cmplz_has_consent('marketing')
        ? 'granted'
        : 'denied';
    const key = analytics + marketing;
    if (lastConsent === key) return;
    window.gtag('consent', 'update', {
        analytics_storage: analytics,
        ad_storage: marketing,
        ad_user_data: marketing,
        ad_personalization: marketing,
    });
    lastConsent = key;
}

document.addEventListener('cmplz_cookie_warning_loaded', syncConsent);
document.addEventListener('cmplz_status_change', syncConsent);
document.addEventListener('cmplz_enable_category', syncConsent);
document.addEventListener('cmplz_fire_categories', syncConsent);
document.addEventListener('cmplz_revoke', syncConsent);
syncConsent();

export {};
