import type { MetricType } from 'web-vitals';

import { onCLS, onINP, onLCP, onTTFB } from 'web-vitals';

import { Ga4Event, pushEvent } from '~/scripts/utils';

const pending = new Map<string, MetricType>();
const reported = new Set<string>();

function flush(): void {
    if (window.cmplz_has_consent?.('statistics') !== true) return;

    for (const metric of pending.values()) {
        pushEvent(Ga4Event.WebVital, {
            metric_name: metric.name,
            metric_value: Number(metric.value.toFixed(4)),
            metric_rating: metric.rating,
            navigation_type: metric.navigationType,
            page_type: window.MinoData.pageType,
            device_type: deviceType,
        });
        reported.add(metric.id);
    }
    pending.clear();
}

function record(metric: MetricType): void {
    if (reported.has(metric.id)) return;
    pending.set(metric.name, metric);
    flush();
}

const deviceType = window.matchMedia('(max-width: 767.98px)').matches
    ? 'mobile'
    : window.matchMedia('(max-width: 991.98px)').matches
      ? 'tablet'
      : 'desktop';

document.addEventListener('cmplz_enable_category', flush);
document.addEventListener('cmplz_cookie_warning_loaded', flush);
document.addEventListener('cmplz_status_change', flush);
window.addEventListener('pageshow', (event) => {
    if (event.persisted) {
        pending.clear();
        reported.clear();
    }
});
onTTFB(record);
onLCP(record);
onCLS(record);
onINP(record);
