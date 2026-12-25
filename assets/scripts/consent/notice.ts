import {
    type ConsentChoice,
    ConsentKind,
    currentChoice,
    emit,
    saveChoice,
    savedChoice,
} from '~/scripts/utils';

import type { ConsentWording } from './wording';

import { ConsentDeck } from './deck';
import { ConsentPlace } from './place';

enum Action {
    Accept = '[data-mino-consent-accept]',
    Close = '[data-mino-consent-close]',
    Next = '[data-mino-consent-step="next"]',
    Previous = '[data-mino-consent-step="previous"]',
    Refuse = '[data-mino-consent-refuse]',
    Save = '[data-mino-consent-save]',
}

const ACTIONS = Object.values(Action).join(', ');
const HOST = '[data-mino-consent-host]';
const HEADING = '[data-mino-consent-heading]';
const TEXT = '[data-mino-consent-text]';
const OTHER_LAYER =
    'body.modal-open, [data-mino-header-bar] [aria-expanded="true"]';
const MANAGED_CLASS = 'mino-consent--managed';
const WAITING_CLASS = 'mino-consent--waiting';
const EVERYTHING: ConsentChoice = {
    [ConsentKind.Statistics]: true,
    [ConsentKind.Marketing]: true,
};
const NOTHING: ConsentChoice = {
    [ConsentKind.Statistics]: false,
    [ConsentKind.Marketing]: false,
};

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
    private lastAction: Action | null = null;

    public constructor(
        template: HTMLTemplateElement,
        private readonly wording: ConsentWording,
        private readonly isManaged: boolean,
        private readonly onClosed: (hadFocus: boolean) => void,
    ) {
        const content = document.importNode(template.content, true);
        this.root = part(content, '.mino-consent');
        this.show(this.startingChoice());
        this.deck = new ConsentDeck(this.root);
        this.root.classList.toggle(MANAGED_CLASS, isManaged);
        this.root.classList.add(WAITING_CLASS);
        this.root.inert = true;
        part(document, HOST).append(this.root);

        const { signal } = this.listening;
        const place = new ConsentPlace(
            this.root,
            () => this.deck.fit(),
            signal,
        );
        if (isManaged) {
            this.appear();
        } else {
            place.whenClear(() => this.appear());
        }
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
        if (this.root.classList.contains(WAITING_CLASS)) {
            this.root.remove();
        } else {
            void this.deck.leave().then(() => this.root.remove());
        }
        this.onClosed(hadFocus);
    }

    private appear(): void {
        this.root.classList.remove(WAITING_CLASS);
        this.root.inert = false;
        this.deck.land();
        emit('mino:consent:moved', {});
    }

    private readonly onClick = ({ detail, target }: MouseEvent): void => {
        const pressed =
            target instanceof Element ? target.closest(ACTIONS) : null;
        const action = Object.values(Action).find((one) =>
            pressed?.matches(one),
        );
        const isSecondClick = detail > 1 && action !== this.lastAction;
        if (!action || isSecondClick) {
            return;
        }
        this.lastAction = action;
        this.run(action);
    };

    private readonly onKeyDown = (event: KeyboardEvent): void => {
        if (
            event.key !== 'Escape' ||
            event.defaultPrevented ||
            this.root.inert ||
            document.querySelector(OTHER_LAYER)
        ) {
            return;
        }
        if (!this.deck.isAtStart) {
            this.show(this.startingChoice());
            this.deck.restart();
        } else if (this.isManaged) {
            this.close();
        }
    };

    private run(action: Action): void {
        switch (action) {
            case Action.Next:
                this.deck.next();
                break;
            case Action.Previous:
                this.deck.previous();
                break;
            case Action.Accept:
                saveChoice(EVERYTHING);
                break;
            case Action.Refuse:
                saveChoice(NOTHING);
                break;
            case Action.Save:
                saveChoice(this.picked());
                break;
            case Action.Close:
                this.close();
                break;
        }
    }

    private startingChoice(): ConsentChoice {
        return this.isManaged ? currentChoice() : (savedChoice() ?? EVERYTHING);
    }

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
