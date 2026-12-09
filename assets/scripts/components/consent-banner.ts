const MOBILE_QUERY = '(max-width: 767.98px)';

enum BannerSelector {
    Banner = '.cmplz-cookiebanner',
    Title = '.cmplz-title',
}

enum BannerClass {
    Visible = 'cmplz-show',
    Collapsed = 'mino-consent-banner--collapsed',
    Tucked = 'mino-consent-banner--tucked',
    Expand = 'mino-consent-banner__expand',
}

const TUCK_AFTER_SCROLL = 80;

const MIN_SCROLL_DELTA = 8;

function tuckWhileScrollingDown(
    banner: HTMLElement,
    expand: HTMLElement,
): () => void {
    let lastY = window.scrollY;

    const onScroll = (): void => {
        const y = Math.max(window.scrollY, 0);
        const delta = y - lastY;
        if (Math.abs(delta) < MIN_SCROLL_DELTA) {
            return;
        }

        lastY = y;
        const tuck =
            delta > 0 &&
            y > TUCK_AFTER_SCROLL &&
            document.activeElement !== expand;
        banner.classList.toggle(BannerClass.Tucked, tuck);
    };

    window.addEventListener('scroll', onScroll, { passive: true });

    return () => {
        window.removeEventListener('scroll', onScroll);
        banner.classList.remove(BannerClass.Tucked);
    };
}

function collapse(banner: HTMLElement): void {
    const title = banner.querySelector(BannerSelector.Title);
    const expand = document.createElement('button');
    expand.type = 'button';
    expand.className = BannerClass.Expand;
    expand.textContent = title?.textContent ?? '';

    const stopTucking = tuckWhileScrollingDown(banner, expand);

    expand.addEventListener('click', () => {
        stopTucking();
        banner.classList.remove(BannerClass.Collapsed);
        banner.setAttribute('aria-modal', 'true');
        expand.remove();
    });

    banner.classList.add(BannerClass.Collapsed);
    banner.setAttribute('aria-modal', 'false');
    banner.append(expand);
}

function initConsentBanner(): void {
    const banner = document.querySelector<HTMLElement>(BannerSelector.Banner);
    if (!banner) {
        return;
    }

    const mobile = window.matchMedia(MOBILE_QUERY);
    let handled = false;

    const collapseOnFirstShow = (): void => {
        if (
            handled ||
            !mobile.matches ||
            !banner.classList.contains(BannerClass.Visible)
        ) {
            return;
        }

        handled = true;
        observer.disconnect();
        collapse(banner);
    };

    const observer = new MutationObserver(collapseOnFirstShow);
    observer.observe(banner, {
        attributes: true,
        attributeFilter: ['class'],
    });

    collapseOnFirstShow();
}

document.addEventListener('DOMContentLoaded', initConsentBanner);
