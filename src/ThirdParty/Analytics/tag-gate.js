(function (settings) {
    const optOut = `ga-disable-${settings.measurementId}`;
    const names = settings.secretParameters.join('|');
    const sentSecret = new RegExp(
        `(%3F|%26)(?:${names})%3D(?:(?!%26|%23)[^&\\s])*`,
        'gi',
    );
    let address = location.href;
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

    function withoutSecrets(url) {
        if (!url) return url;
        const cleaned = new URL(url);
        const secrets = settings.secretParameters.filter((name) =>
            cleaned.searchParams.has(name),
        );
        secrets.forEach((name) => cleaned.searchParams.delete(name));
        return secrets.length > 0 ? cleaned.href : url;
    }

    function isMeasurement(url) {
        const { hostname, pathname } = new URL(url, location.href);
        return (
            pathname.endsWith('/g/collect') || hostname.endsWith('.clarity.ms')
        );
    }

    function cleanHit(content) {
        return typeof content === 'string'
            ? content.replace(sentSecret, '$1')
            : content;
    }

    function guardRequests() {
        if (isGuarded) return;
        isGuarded = true;
        const send = window.fetch;
        const beacon = navigator.sendBeacon;
        window.fetch = function (request, options) {
            const url = String(
                request instanceof Request ? request.url : request,
            );
            if (!isMeasurement(url)) return send.apply(window, arguments);
            if (isRefused)
                return Promise.resolve(new Response(null, { status: 204 }));
            return request instanceof Request
                ? send.apply(window, arguments)
                : send.call(
                      window,
                      cleanHit(url),
                      options && { ...options, body: cleanHit(options.body) },
                  );
        };
        navigator.sendBeacon = function (url, body) {
            if (!isMeasurement(url)) return beacon.apply(navigator, arguments);
            return (
                isRefused ||
                beacon.call(navigator, cleanHit(String(url)), cleanHit(body))
            );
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

    function parts(url) {
        const { origin, pathname, searchParams } = new URL(url);
        const chosen = (isPage) =>
            [...searchParams]
                .filter(
                    ([name]) =>
                        settings.pageParameters.includes(name) === isPage,
                )
                .map((entry) => entry.join('='))
                .sort()
                .join('&');
        return {
            path: origin + pathname,
            page: chosen(true),
            filters: chosen(false),
            isNumbered: searchParams.has(settings.pageNumber),
        };
    }

    function isSamePage(before, after) {
        const from = parts(before);
        const to = parts(after);
        return (
            from.path === to.path &&
            (from.page === to.page ||
                (from.filters !== to.filters && !to.isNumbered))
        );
    }

    sync();

    const cleanAddress = withoutSecrets(address);
    const cleanReferrer = withoutSecrets(document.referrer);
    const hasSecretAddress = cleanAddress !== address;
    if (hasSecretAddress) {
        window.gtag('set', 'page_location', cleanAddress);
        guardRequests();
    }
    if (cleanReferrer !== document.referrer)
        window.gtag('set', 'page_referrer', cleanReferrer);

    document.addEventListener('mino:consent:saved', sync);
    window.addEventListener('popstate', (event) => {
        const before = address;
        address = location.href;
        if (!isSamePage(address, before)) return;
        event.stopImmediatePropagation();
        document.dispatchEvent(
            new CustomEvent('mino:address:returned', { detail: {} }),
        );
    });
    window.minoTags = {
        hasSecretAddress,
        changeAddress(method, state, url) {
            const next = new URL(url, location.href).href;
            const isQuiet =
                isSamePage(address, next) || withoutSecrets(next) !== next;
            (isQuiet ? History.prototype : history)[method].call(
                history,
                state,
                '',
                next,
            );
            address = location.href;
        },
    };
})(window.minoTagSettings);
