import { beforeEach, expect, it, vi } from 'vitest';

vi.mock('@minomarkt/shared/phone', () => ({
    isPhone: (phone: string) => phone === '020 000 1234',
}));

const load = () => import('~/lib/phone-check');

beforeEach(() => {
    vi.resetModules();
});

it('refuses no number before it can check one', async () => {
    const { isPhoneSoFar, loadPhoneCheck } = await load();
    expect(isPhoneSoFar('12')).toBe(true);
    await loadPhoneCheck();
    expect(isPhoneSoFar('12')).toBe(false);
    expect(isPhoneSoFar('020 000 1234')).toBe(true);
});

it('checks a form only when the number can be checked', async () => {
    const { afterPhoneCheck, isPhoneSoFar } = await load();
    const check = afterPhoneCheck((phone: string) => isPhoneSoFar(phone));
    await expect(check('12')).resolves.toBe(false);
});

it('leaves a number to the shop when the check does not load', async () => {
    const report = vi.fn();
    vi.stubGlobal('reportError', report);
    const { afterPhoneCheck, isPhoneSoFar, phoneCheck } = await load();
    const fault = new Error('Offline');
    vi.spyOn(phoneCheck, 'load').mockRejectedValue(fault);
    const check = afterPhoneCheck((phone: string) => isPhoneSoFar(phone));
    await expect(check('12')).resolves.toBe(true);
    expect(report).toHaveBeenCalledExactlyOnceWith(fault);
    vi.unstubAllGlobals();
});
