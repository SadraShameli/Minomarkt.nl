import { DrawingName } from '~/components/drawings/names';
import { PanelTone } from '~/components/page/panels';

import { AccountSection } from './sections';

interface SectionLook {
    readonly drawing: DrawingName | null;
    readonly introduction: string | null;
    readonly title: string;
    readonly tone: PanelTone;
}

const DETAILS_TITLE = 'Mijn gegevens';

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
        title: 'Bestelgegevens',
        tone: PanelTone.Dark,
    },
    [AccountSection.Orders]: {
        drawing: DrawingName.Bag,
        introduction: 'Bekijk en volg de status van je bestellingen.',
        title: 'Mijn bestellingen',
        tone: PanelTone.Sand,
    },
    [AccountSection.Overview]: {
        drawing: null,
        introduction: null,
        title: 'Mijn account',
        tone: PanelTone.Sand,
    },
    [AccountSection.Points]: {
        drawing: null,
        introduction: null,
        title: 'Mino Punten',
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
        introduction:
            'Bewaar je favoriete gerechten om ze later snel terug te vinden en te bestellen.',
        title: 'Verlanglijst',
        tone: PanelTone.Warm,
    },
};
