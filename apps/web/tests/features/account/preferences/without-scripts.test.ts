import { NewsletterChange } from '@minomarkt/shared/shapes/account';
import { beforeEach, expect, it, vi } from 'vitest';

import {
    type PassedMessage,
    readPassed,
    writePassed,
} from '~/components/messages/passed-message';
import { preferencesWithoutScripts } from '~/features/account/preferences/without-scripts';

const mocks = vi.hoisted(() => ({
    goWithMessages:
        vi.fn<
            (address: string, messages: readonly PassedMessage[]) => void
        >(),
    submitPreferences: vi.fn(),
}));

vi.mock('~/components/messages/pass-messages', () => mocks);
vi.mock('~/features/account/preferences/actions', () => mocks);

beforeEach(() => {
    vi.resetAllMocks();
});

it.each([null, ...Object.values(NewsletterChange)])(
    'says what was saved after the newsletter change %s',
    async (newsletterChange) => {
        mocks.submitPreferences.mockResolvedValue({
            newsletterChange,
            result: 'done',
        });
        const data = new FormData();
        data.set('reminder', 'on');
        data.set('pickupTime', '');
        await preferencesWithoutScripts(
            { isNewsletterOn: false, owner: 'cus_1' },
            data,
        );
        expect(mocks.submitPreferences).toHaveBeenCalledExactlyOnceWith({
            changes: { pickupTime: null, reminder: true, reviewRequest: false },
            owner: 'cus_1',
        });
        const messages = mocks.goWithMessages.mock.calls[0]?.[1] ?? [];
        expect(readPassed(writePassed(messages))).toHaveLength(1);
    },
);
