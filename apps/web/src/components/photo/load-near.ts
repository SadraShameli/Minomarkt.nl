export function loadNearPhotos(signal?: AbortSignal): void {
    const WAITING = 'img[data-far]:not([data-held], [data-near])';
    const NEAR = { rootMargin: '600px 200px', scrollMargin: '200px' };

    const near = new IntersectionObserver((entries) => {
        for (const { isIntersecting, target } of entries) {
            if (isIntersecting) {
                near.unobserve(target);
                for (const photo of target.querySelectorAll<HTMLElement>(
                    WAITING,
                )) {
                    photo.dataset.near = '';
                }
            }
        }
    }, NEAR);

    const follow = (part: ParentNode): void => {
        for (const photo of part.querySelectorAll(WAITING)) {
            if (photo.parentElement) {
                near.observe(photo.parentElement);
            }
        }
    };

    const changes = new MutationObserver((records) => {
        for (const { addedNodes, target, type } of records) {
            if (type === 'attributes') {
                follow(target.parentElement ?? document);
            }
            for (const node of addedNodes) {
                if (node instanceof HTMLImageElement) {
                    follow(node.parentElement ?? document);
                } else if (node instanceof Element) {
                    follow(node);
                }
            }
        }
    });
    changes.observe(document, {
        attributeFilter: ['data-held'],
        childList: true,
        subtree: true,
    });
    follow(document);
    signal?.addEventListener('abort', () => {
        changes.disconnect();
        near.disconnect();
    });
}
