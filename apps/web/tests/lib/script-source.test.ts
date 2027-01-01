import { runInNewContext } from 'node:vm';

import { expect, it, vi } from 'vitest';

import { scriptSource } from '~/lib/script-source';

it('is the same script without the spaces before its lines', () => {
    const say = vi.fn();
    function speak(word: string): void {
        if (word !== '') {
            say(`Lekker  ${word}`);
        }
    }
    const source = scriptSource(speak);
    expect(source).not.toMatch(/\n\s/);
    runInNewContext(`${source}('pizza')`, { say });
    expect(say).toHaveBeenCalledExactlyOnceWith('Lekker  pizza');
});
