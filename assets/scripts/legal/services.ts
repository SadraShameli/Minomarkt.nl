import { fold } from '~/scripts/utils';

const SERVICE = 'details.cmplz-dropdown';

export function initServices(page: HTMLElement): void {
    for (const service of page.querySelectorAll<HTMLDetailsElement>(SERVICE)) {
        service.querySelector('summary')?.addEventListener('click', (event) => {
            if (
                event.target instanceof Element &&
                event.target.closest('input, label')
            ) {
                return;
            }
            event.preventDefault();
            fold({
                box: service,
                opens:
                    !service.open ||
                    service.dataset['minoFolding'] === 'closing',
                show: (visible) => {
                    service.open = visible;
                },
            });
        });
    }
}
