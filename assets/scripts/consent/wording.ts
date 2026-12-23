import type { ConsentChoice } from '~/scripts/utils';

function text(template: HTMLTemplateElement, name: string): string {
    const value = template.dataset[name];
    if (value === undefined) {
        throw new Error(`The cookie notice misses the text "${name}".`);
    }

    return value;
}

export class ConsentWording {
    public readonly title: string;
    private readonly on: string;
    private readonly off: string;
    private readonly stateText: string;
    private readonly savedText: string;

    public constructor(template: HTMLTemplateElement) {
        this.title = text(template, 'minoConsentTitle');
        this.on = text(template, 'minoConsentOn');
        this.off = text(template, 'minoConsentOff');
        this.stateText = text(template, 'minoConsentState');
        this.savedText = text(template, 'minoConsentSaved');
    }

    public state(choice: ConsentChoice): string {
        return this.fill(this.stateText, choice);
    }

    public saved(choice: ConsentChoice): string {
        return this.fill(this.savedText, choice);
    }

    private fill(sentence: string, choice: ConsentChoice): string {
        return sentence
            .replace('%statistics%', this.word(choice.statistics))
            .replace('%marketing%', this.word(choice.marketing));
    }

    private word(isOn: boolean): string {
        return isOn ? this.on : this.off;
    }
}
