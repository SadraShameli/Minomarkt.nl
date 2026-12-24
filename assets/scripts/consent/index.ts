import '~/styles/consent.scss';
import { currentChoice, onChoiceSaved } from '~/scripts/utils';

import { ConsentNotice } from './notice';
import { ConsentOpener } from './opener';
import { ConsentWording } from './wording';

const FIRST_LINK = '[data-mino-header-bar] a';

function createStatus(): HTMLElement {
    const status = document.createElement('p');
    status.className = 'visually-hidden';
    status.setAttribute('role', 'status');
    document.body.append(status);

    return status;
}

export function initConsent(
    template: HTMLTemplateElement,
    button: HTMLElement | null,
    opensNow: boolean,
): void {
    const wording = new ConsentWording(template);
    const status = createStatus();
    const opener = button && new ConsentOpener(button);
    let notice: ConsentNotice | null = null;

    const rest = (hadFocus: boolean): void => {
        notice = null;
        opener?.show();
        if (hadFocus && !opener?.focus()) {
            document
                .querySelector<HTMLElement>(FIRST_LINK)
                ?.focus({ preventScroll: true });
        }
    };
    const open = (isManaged: boolean): void => {
        opener?.hide();
        status.textContent = '';
        notice = new ConsentNotice(template, wording, isManaged, rest);
    };

    onChoiceSaved(() => {
        if (!notice) {
            return;
        }
        notice.close();
        window.setTimeout(() => {
            status.textContent = wording.saved(currentChoice());
        });
    });

    opener?.onPress(() => {
        open(true);
        notice?.focus();
    });
    if (opensNow) {
        open(false);
    } else {
        rest(false);
    }
}
