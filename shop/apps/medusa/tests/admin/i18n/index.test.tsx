import { beforeEach, describe, expect, it, vi } from 'vitest';

async function loadTexts() {
    vi.resetModules();
    return (await import('../../../src/admin/i18n/index.ts')).default;
}

beforeEach(() => {
    localStorage.clear();
});

describe('the texts of the dashboard', () => {
    it('start in Dutch', async () => {
        await loadTexts();
        expect(localStorage.getItem('lng')).toBe('nl');
    });

    it('keep the language that a person chose', async () => {
        localStorage.setItem('lng', 'en');
        await loadTexts();
        expect(localStorage.getItem('lng')).toBe('en');
    });

    it('leave the words of Medusa alone in another language', async () => {
        const { en, nl } = await loadTexts();
        const { translation, ...parts } = nl;
        expect(en).toEqual(parts);
        expect(translation).toHaveProperty('login.mfa.description');
    });
});
