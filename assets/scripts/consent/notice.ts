import {
    type ConsentChoice,
    ConsentKind,
    currentChoice,
    MOTION_QUERY,
    saveChoice,
} from '~/scripts/utils';

import type { ConsentWording } from './wording';

import { ConsentDeck } from './deck';

const HEADING = '[data-mino-consent-heading]';
const TEXT = '[data-mino-consent-text]';
const STEP = '[data-mino-consent-step]';
const SAVE = '[data-mino-consent-save]';
const CLOSE = '[data-mino-consent-close]';
const ACCEPT = '[data-mino-consent-accept]';
const REFUSE = '[data-mino-consent-refuse]';
const OTHER_LAYER =
    'body.modal-open, [data-mino-header-bar] [aria-expanded="true"]';
const MANAGED_CLASS = 'mino-consent--managed';
const EVERYTHING: ConsentChoice = {
    [ConsentKind.Statistics]: true,
    [ConsentKind.Marketing]: true,
};
const NOTHING: ConsentChoice = {
    [ConsentKind.Statistics]: false,
    [ConsentKind.Marketing]: false,
};
const NEXT = 'next';
const LEAVING = { duration: 200, easing: 'ease-in' };

function part<T extends HTMLElement>(root: ParentNode, selector: string): T {
    const element = root.querySelector<T>(selector);
    if (!element) {
        throw new Error(`The cookie notice misses "${selector}".`);
    }

    return element;
}

export class ConsentNotice {
    private readonly root: HTMLElement;
    private readonly deck: ConsentDeck;
    private readonly listening = new AbortController();

    public constructor(
        template: HTMLTemplateElement,
        private readonly wording: ConsentWording,
        private readonly isManaged: boolean,
        private readonly onClosed: (hadFocus: boolean) => void,
    ) {
        const content = document.importNode(template.content, true);
        this.root = part(content, '.mino-consent');
        this.show(currentChoice());
        this.deck = new ConsentDeck(this.root);
        this.root.classList.toggle(MANAGED_CLASS, isManaged);
        document.body.prepend(this.root);

        const { signal } = this.listening;
        this.root.addEventListener('click', this.onClick, { signal });
        document.addEventListener('keydown', this.onKeyDown, { signal });
    }

    public focus(): void {
        this.deck.focus();
    }

    public close(): void {
        if (this.listening.signal.aborted) {
            return;
        }
        this.listening.abort();
        const hadFocus = this.root.contains(document.activeElement);
        this.root.inert = true;
        if (window.matchMedia(MOTION_QUERY).matches) {
            void this.root
                .animate({ opacity: [1, 0] }, LEAVING)
                .finished.finally(() => this.root.remove());
        } else {
            this.root.remove();
        }
        this.onClosed(hadFocus);
    }

    private readonly onClick = ({ target }: Event): void => {
        if (!(target instanceof Element)) {
            return;
        }
        const step = target.closest<HTMLElement>(STEP);
        if (step) {
            if (step.dataset.minoConsentStep === NEXT) {
                this.deck.next();
            } else {
                this.deck.previous();
            }
        } else if (target.closest(ACCEPT)) {
            saveChoice(EVERYTHING);
        } else if (target.closest(REFUSE)) {
            saveChoice(NOTHING);
        } else if (target.closest(SAVE)) {
            saveChoice(this.picked());
        } else if (target.closest(CLOSE)) {
            this.close();
        }
    };

    private readonly onKeyDown = (event: KeyboardEvent): void => {
        if (
            event.key !== 'Escape' ||
            event.defaultPrevented ||
            document.querySelector(OTHER_LAYER)
        ) {
            return;
        }
        if (!this.deck.isAtStart) {
            this.show(currentChoice());
            this.deck.restart();
        } else if (this.isManaged) {
            this.close();
        }
    };

    private show(choice: ConsentChoice): void {
        this.radio(ConsentKind.Statistics, choice.statistics).checked = true;
        this.radio(ConsentKind.Marketing, choice.marketing).checked = true;
        if (this.isManaged) {
            part(this.root, HEADING).textContent = this.wording.title;
            part(this.root, TEXT).textContent = this.wording.state(choice);
        }
    }

    private picked(): ConsentChoice {
        return {
            [ConsentKind.Statistics]: this.radio(ConsentKind.Statistics, true)
                .checked,
            [ConsentKind.Marketing]: this.radio(ConsentKind.Marketing, true)
                .checked,
        };
    }

    private radio(kind: ConsentKind, isOn: boolean): HTMLInputElement {
        return part(
            this.root,
            `input[name="mino-consent-${kind}"][value="${isOn ? '1' : '0'}"]`,
        );
    }
}
