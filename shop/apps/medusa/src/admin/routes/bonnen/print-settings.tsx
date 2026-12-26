import {
    Container,
    Heading,
    Label,
    Select,
    Switch,
} from '@medusajs/ui';
import { PaperLayout } from '@minomarkt/shared/values/order';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';
import { useId } from 'react';
import { useTranslation } from 'react-i18next';

import type { PrintStationView } from '../../../workflows/printing/read/board-shape.ts';
import { useSetting } from '../../components/settings/fields.tsx';
import { SettingsForm } from '../../components/settings/settings-form.tsx';
import { PaperSelect } from './receipt-preview.tsx';

const NO_STATION = 'none';

interface PrintSettingsProps {
    readonly stations: readonly PrintStationView[];
}

function Fields({ stations }: PrintSettingsProps) {
    const { t } = useTranslation('printing');
    const ids = { automatic: useId(), paper: useId(), station: useId() };
    const paper = useSetting('paper');
    const station = useSetting('stationId');
    const automatic = useSetting('automaticRelease');
    const chosenPaper =
        paper.value === PaperLayout.A4 ? PaperLayout.A4 : PaperLayout.Thermal;
    const fitting = stations.filter((one) => one.paper === chosenPaper);
    const chosen =
        fitting.find(({ id }) => id === station.value)?.id ?? NO_STATION;

    function chooseStation(id: string | null): void {
        station.onChange(id);
        if (id === null || chosen === NO_STATION) {
            automatic.onChange(false);
        }
    }

    return (
        <Container className="flex flex-col gap-y-4">
            <Heading level="h2">{t('settings.title')}</Heading>
            <Label htmlFor={ids.paper}>{t('pair.paper')}</Label>
            <PaperSelect
                id={ids.paper}
                onChoose={(next) => {
                    paper.onChange(next);
                    if (next !== chosenPaper) {
                        chooseStation(null);
                    }
                }}
                value={chosenPaper}
            />
            <Label htmlFor={ids.station}>{t('settings.station')}</Label>
            <Select
                onValueChange={(id) =>
                    chooseStation(id === NO_STATION ? null : id)
                }
                value={chosen}
            >
                <Select.Trigger id={ids.station}>
                    <Select.Value />
                </Select.Trigger>
                <Select.Content>
                    <Select.Item value={NO_STATION}>
                        {t('stations.none')}
                    </Select.Item>
                    {fitting.map(({ id, name }) => (
                        <Select.Item key={id} value={id}>
                            {name}
                        </Select.Item>
                    ))}
                </Select.Content>
            </Select>
            <div className="flex items-center gap-x-3">
                <Switch
                    checked={
                        automatic.value === true && chosen !== NO_STATION
                    }
                    disabled={chosen === NO_STATION}
                    id={ids.automatic}
                    onCheckedChange={automatic.onChange}
                />
                <Label htmlFor={ids.automatic}>
                    {t('settings.automatic')}
                </Label>
            </div>
        </Container>
    );
}

export function PrintSettings({ stations }: PrintSettingsProps) {
    return (
        <SettingsForm group={SettingGroup.Printing}>
            <Fields stations={stations} />
        </SettingsForm>
    );
}
