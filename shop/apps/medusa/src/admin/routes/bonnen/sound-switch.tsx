import { Label, Switch, Text } from '@medusajs/ui';
import { useEffect, useId, useState } from 'react';
import { useTranslation } from 'react-i18next';

import type { PrintJobView } from '../../../workflows/printing/read/board-shape.ts';
import { Announcements } from './announcements.ts';

const Sound = {
    Off: 'off',
    On: 'on',
    Failed: 'failed',
} as const;

type Sound = (typeof Sound)[keyof typeof Sound];

export function SoundSwitch({
    jobs,
}: {
    readonly jobs: readonly PrintJobView[] | undefined;
}) {
    const { t } = useTranslation('printing');
    const id = useId();
    const [announcements] = useState(() => new Announcements());
    const [sound, setSound] = useState<Sound>(Sound.Off);

    useEffect(() => {
        if (jobs === undefined) {
            return;
        }
        try {
            announcements.announce(jobs);
        } catch {
            setSound(Sound.Failed);
        }
    }, [announcements, jobs]);

    useEffect(
        () => () => {
            void announcements.switchOff();
        },
        [announcements],
    );

    async function change(isWanted: boolean): Promise<void> {
        try {
            await (isWanted
                ? announcements.switchOn()
                : announcements.switchOff());
            setSound(isWanted ? Sound.On : Sound.Off);
        } catch {
            setSound(Sound.Failed);
        }
    }

    return (
        <div className="flex flex-col gap-y-1">
            <div className="flex items-center gap-x-2">
                <Switch
                    checked={sound === Sound.On}
                    id={id}
                    onCheckedChange={(isWanted) => void change(isWanted)}
                />
                <Label htmlFor={id} size="small">
                    {t('sound.label')}
                </Label>
            </div>
            {sound === Sound.Failed && (
                <Text
                    className="text-ui-tag-orange-text"
                    role="alert"
                    size="small"
                >
                    {t('sound.unavailable')}
                </Text>
            )}
        </div>
    );
}
