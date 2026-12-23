import '~/styles/consent.scss';
import { currentChoice, onChoiceSaved } from '~/scripts/utils';

import { ConsentNotice } from './notice';
import { ConsentWording } from './wording';

const FOOTER = '.mino-footer';
const FIRST_LINK = '[data-mino-header-bar] a';
const AT_FOOTER_CLASS = 'mino-consent-button--at-footer';

function createStatus(): HTMLElement {
    const status = document.createElement('p');
    status.className = 'visually-hidden';
    status.setAttribute('role', 'status');
    document.body.append(status);

    return status;
}

function stepAsideForFooter(opener: HTMLElement): void {
    const footer = document.querySelector(FOOTER);
    if (!footer) {
        return;
    }
    new IntersectionObserver(([entry]) => {
        opener.classList.toggle(
            AT_FOOTER_CLASS,
            entry?.isIntersecting ?? false,
        );
    }).observe(footer);
}

export function initConsent(
    template: HTMLTemplateElement,
    opener: HTMLElement | null,
    opensNow: boolean,
): void {
    const wording = new ConsentWording(template);
    const status = createStatus();
    let notice: ConsentNotice | null = null;

    const rest = (hadFocus: boolean): void => {
        notice = null;
        if (opener) {
            opener.hidden = false;
        }
        if (hadFocus) {
            (opener ?? document.querySelector<HTMLElement>(FIRST_LINK))?.focus({
                preventScroll: true,
            });
        }
    };
    const open = (isManaged: boolean): void => {
        if (opener) {
            opener.hidden = true;
        }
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

    if (opener) {
        stepAsideForFooter(opener);
        opener.addEventListener('click', () => {
            open(true);
            notice?.focus();
        });
    }
    if (opensNow) {
        open(false);
    } else {
        rest(false);
    }
}
