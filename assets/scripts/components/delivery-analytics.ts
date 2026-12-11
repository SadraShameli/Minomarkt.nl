import { Ga4Event, pushEvent } from '~/scripts/utils';

enum DeliveryLink {
    Selector = '[data-mino-delivery-link]',
    FallbackPlacement = 'other',
}

function onClick(event: Event): void {
    const target = event.target;
    if (!(target instanceof Element)) {
        return;
    }

    const link = target.closest<HTMLElement>(DeliveryLink.Selector);
    if (link === null) {
        return;
    }

    pushEvent(Ga4Event.DeliveryClick, {
        placement:
            link.dataset.minoDeliveryPlacement ??
            DeliveryLink.FallbackPlacement,
    });
}

document.addEventListener('click', onClick);
