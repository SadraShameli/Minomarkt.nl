import { DrawingName } from '~/components/drawings/names';
import { PanelTone } from '~/components/page/panels';

import { AccountSection } from './sections';

interface SectionLook {
    readonly drawing: DrawingName | null;
    readonly introduction: 'orders.text' | 'saved.text' | null;
    readonly title: `frame.titles.${'account' | 'details' | 'order' | 'orders' | 'points' | 'saved'}`;
    readonly tone: PanelTone;
}

const DETAILS_TITLE = 'frame.titles.details';

export const SECTION_LOOKS: Readonly<Record<AccountSection, SectionLook>> = {
    [AccountSection.Addresses]: {
        drawing: DrawingName.House,
        introduction: null,
        title: DETAILS_TITLE,
        tone: PanelTone.Sand,
    },
    [AccountSection.Details]: {
        drawing: DrawingName.Card,
        introduction: null,
        title: DETAILS_TITLE,
        tone: PanelTone.Sand,
    },
    [AccountSection.Order]: {
        drawing: null,
        introduction: null,
        title: 'frame.titles.order',
        tone: PanelTone.Dark,
    },
    [AccountSection.Orders]: {
        drawing: DrawingName.Bag,
        introduction: 'orders.text',
        title: 'frame.titles.orders',
        tone: PanelTone.Sand,
    },
    [AccountSection.Overview]: {
        drawing: null,
        introduction: null,
        title: 'frame.titles.account',
        tone: PanelTone.Sand,
    },
    [AccountSection.Points]: {
        drawing: null,
        introduction: null,
        title: 'frame.titles.points',
        tone: PanelTone.Dark,
    },
    [AccountSection.Preferences]: {
        drawing: DrawingName.Plate,
        introduction: null,
        title: DETAILS_TITLE,
        tone: PanelTone.Sand,
    },
    [AccountSection.Saved]: {
        drawing: DrawingName.Heart,
        introduction: 'saved.text',
        title: 'frame.titles.saved',
        tone: PanelTone.Warm,
    },
};
