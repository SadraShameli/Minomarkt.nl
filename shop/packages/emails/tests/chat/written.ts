import type { ChatKind } from '../../src/define.ts';
import { CHAT_MESSAGES } from '../../src/registry.ts';
import { chatSamples } from '../../src/samples/index.ts';
import { shop } from '../shop.ts';

export function writtenAlert(kind: ChatKind, name?: string) {
    const sample = chatSamples[kind]?.find(
        (one) => name === undefined || one.name === name,
    );
    if (!sample) {
        throw new Error(`${kind} has no sample ${name ?? ''}`);
    }
    const { buttons, text } = CHAT_MESSAGES.find(kind).write(
        sample.values,
        shop,
    );
    return {
        buttons: buttons.flat().map((button) => ({
            content: 'url' in button ? button.url : button.data,
            text: button.text,
        })),
        text: text.replaceAll('\u00A0', ' '),
    };
}
