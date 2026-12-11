import { Ga4Event, pushEvent } from '~/scripts/utils';

enum DeliveryLink {
    Anchor = 'a[href]',
    Tagged = '[data-mino-delivery-link]',
    FallbackPlacement = 'other',
}

function isDeliveryLink(link: HTMLAnchorElement): boolean {
    const { deliveryHost } = window.MinoData.analytics;

    return (
        link.matches(DeliveryLink.Tagged) ||
        (deliveryHost !== null && link.hostname.toLowerCase() === deliveryHost)
    );
}

function onClick(event: Event): void {
    const target = event.target;
    if (!(target instanceof Element)) {
        return;
    }

    const link = target.closest<HTMLAnchorElement>(DeliveryLink.Anchor);
    if (link === null || !isDeliveryLink(link)) {
        return;
    }

    pushEvent(Ga4Event.DeliveryClick, {
        placement:
            link.dataset.minoDeliveryPlacement ??
            DeliveryLink.FallbackPlacement,
    });
}

document.addEventListener('click', onClick);
