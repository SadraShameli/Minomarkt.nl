import { beforeEach, describe, expect, it, vi } from 'vitest';

import type * as Measuring from '~/features/measuring';
import { followSearchClicks } from '~/features/search/search-clicks';

const { followAlgoliaMeasuring, insights, loaded } = vi.hoisted(() => ({
    followAlgoliaMeasuring:
        vi.fn<typeof Measuring.followAlgoliaMeasuring>(),
    insights: vi.fn<(method: string, ...given: unknown[]) => void>(),
    loaded: vi.fn(),
}));

vi.mock('search-insights', () => {
    loaded();
    return { default: insights };
});
vi.mock('~/features/measuring', () => ({ followAlgoliaMeasuring }));

const CLICK = {
    id: 'dish_1',
    isDish: true,
    listName: 'site_v3',
    place: 2,
    queryNumber: 'query_1',
};
const SHOWN = { ids: ['dish_1', 'pages-3'], listName: 'site_v3' };

const keepClick = vi.fn();
const stopFollowing = vi.fn();
let choose: (isYes: boolean) => void;

function follow() {
    return followSearchClicks({ appId: 'APP', searchKey: 'invented' });
}

function sentMethods(): unknown[] {
    return insights.mock.calls.map(([method]) => method);
}

beforeEach(() => {
    vi.clearAllMocks();
    followAlgoliaMeasuring.mockImplementation((_mayLeave, tell) => {
        choose = (isYes) =>
            tell(isYes ? { keepClick, visitorToken: 'anonymous-1' } : null);
        choose(false);
        return stopFollowing;
    });
});

describe('clicks on results', () => {
    it('load nothing and say nothing without a yes', async () => {
        const clicks = follow();
        clicks.noteShown(SHOWN);
        clicks.noteClicked(CLICK);
        await Promise.resolve();
        expect(clicks.readVisitorToken()).toBeNull();
        expect(loaded).not.toHaveBeenCalled();
        expect(insights).not.toHaveBeenCalled();
        expect(keepClick).not.toHaveBeenCalled();
    });

    it('are sent after a yes, without a cookie of Algolia', async () => {
        const clicks = follow();
        choose(true);
        clicks.noteShown(SHOWN);
        clicks.noteClicked(CLICK);
        await vi.waitFor(() => expect(insights).toHaveBeenCalledTimes(3));
        expect(insights.mock.calls).toEqual([
            [
                'init',
                expect.objectContaining({
                    useCookie: false,
                    userToken: 'anonymous-1',
                }),
            ],
            [
                'viewedObjectIDs',
                {
                    eventName: 'Result Viewed',
                    index: 'site_v3',
                    objectIDs: ['dish_1', 'pages-3'],
                },
            ],
            [
                'clickedObjectIDsAfterSearch',
                {
                    eventName: 'Result Clicked',
                    index: 'site_v3',
                    objectIDs: ['dish_1'],
                    positions: [2],
                    queryID: 'query_1',
                },
            ],
        ]);
        expect(keepClick).toHaveBeenCalledExactlyOnceWith({
            dishId: 'dish_1',
            listName: 'site_v3',
            queryNumber: 'query_1',
        });
        expect(clicks.readVisitorToken()).toBe('anonymous-1');
    });

    it('keep only dishes for later', () => {
        const clicks = follow();
        choose(true);
        clicks.noteClicked({ ...CLICK, id: 'pages-3', isDish: false });
        expect(keepClick).not.toHaveBeenCalled();
    });

    it('stop at once when the yes is taken back', async () => {
        const clicks = follow();
        choose(true);
        await vi.waitFor(() => expect(sentMethods()).toEqual(['init']));
        choose(false);
        clicks.noteShown(SHOWN);
        clicks.noteClicked(CLICK);
        await vi.waitFor(() =>
            expect(insights).toHaveBeenLastCalledWith(
                'init',
                expect.objectContaining({ userHasOptedOut: true }),
            ),
        );
        expect(sentMethods()).toEqual(['init', 'init']);
        expect(clicks.readVisitorToken()).toBeNull();
    });

    it('stop following when the field goes away', () => {
        follow().stop();
        expect(stopFollowing).toHaveBeenCalledTimes(1);
    });
});
