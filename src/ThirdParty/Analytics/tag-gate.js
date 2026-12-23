(function (settings) {
    const optOut = `ga-disable-${settings.measurementId}`;
    let consent = '';
    let isGuarded = false;
    let isPageCounted = false;
    let isRefused = false;

    window.gtag =
        window.gtag ||
        function () {
            window[gtm4wp_datalayer_name].push(arguments);
        };

    function cookies() {
        return document.cookie.split(';').map((cookie) => cookie.trim());
    }

    function isStatistics(name) {
        return settings.statisticsCookies.some((known) =>
            known.endsWith('*')
                ? name.startsWith(known.slice(0, -1))
                : name === known,
        );
    }

    function allowedKinds() {
        const prefix = `${settings.cookie}=`;
        const saved = cookies().find((cookie) => cookie.startsWith(prefix));
        const parts = saved
            ? saved.slice(prefix.length).split(settings.separator)
            : [];
        return parts.shift() === settings.version ? parts : null;
    }

    function isMeasurement(url) {
        const { hostname, pathname } = new URL(url, location.href);
        return (
            pathname.endsWith('/g/collect') || hostname.endsWith('.clarity.ms')
        );
    }

    function guardRequests() {
        if (isGuarded) return;
        isGuarded = true;
        const send = window.fetch;
        const beacon = navigator.sendBeacon;
        window.fetch = function (request) {
            const url = String(
                request instanceof Request ? request.url : request,
            );
            if (!isMeasurement(url)) return send.apply(window, arguments);
            return isRefused
                ? Promise.resolve(new Response(null, { status: 204 }))
                : send.apply(window, arguments);
        };
        navigator.sendBeacon = function (url) {
            return isRefused && isMeasurement(url)
                ? true
                : beacon.apply(navigator, arguments);
        };
    }

    function clearStatistics() {
        if (window._paq) window._paq.push(['requireConsent']);
        if (typeof window.clarity === 'function') {
            window.clarity('consentv2', {
                analytics_Storage: 'denied',
                ad_Storage: 'denied',
            });
            window.clarity('stop');
        }
        cookies().forEach((cookie) => {
            const name = cookie.split('=')[0];
            if (!isStatistics(name)) return;
            const expired = `${name}=; Max-Age=0; Path=/`;
            document.cookie = expired;
            document.cookie = `${expired}; Domain=${location.hostname}`;
        });
    }

    function sync() {
        const allowed = allowedKinds();
        const wasRefused = isRefused;
        isRefused = allowed
            ? !allowed.includes('statistics')
            : cookies().includes(settings.earlierRefusal);
        if (isRefused || wasRefused) window[optOut] = isRefused;
        if (isRefused) {
            if (consent) guardRequests();
            clearStatistics();
        }

        const analytics = isRefused ? 'denied' : 'granted';
        const ads = allowed?.includes('marketing') ? 'granted' : 'denied';
        if (analytics + ads !== consent) {
            window.gtag('consent', consent ? 'update' : 'default', {
                analytics_storage: analytics,
                ad_storage: ads,
                ad_user_data: ads,
                ad_personalization: ads,
                personalization_storage: ads,
                functionality_storage: 'granted',
                security_storage: 'granted',
            });
            if (!isRefused && !isPageCounted && consent)
                window.gtag('event', 'page_view');
            consent = analytics + ads;
        }
        isPageCounted = isPageCounted || !isRefused;
    }

    sync();
    document.addEventListener('mino:consent:saved', sync);
})(window.minoTagSettings);
