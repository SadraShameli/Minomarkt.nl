import { enterFoldContent } from '~/scripts/motion';
import { fold, MOTION_QUERY } from '~/scripts/utils';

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
            const opens =
                !service.open || service.dataset['minoFolding'] === 'closing';
            fold({
                box: service,
                opens,
                show: (visible) => {
                    service.open = visible;
                },
            });
            if (opens && window.matchMedia(MOTION_QUERY).matches) {
                enterFoldContent([...service.children].slice(1));
            }
        });
    }
}
