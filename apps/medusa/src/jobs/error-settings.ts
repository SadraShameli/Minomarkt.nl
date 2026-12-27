import { writeErrorSettings } from '../workflows/running/write-error-settings';

export const config = {
    name: 'error-settings',
    schedule: '* * * * *',
};

export default async function keepErrorSettings(): Promise<void> {
    await writeErrorSettings();
}
