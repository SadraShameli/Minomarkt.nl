import { z } from 'zod';

export const Machine = {
    Mac: 'mac',
    Pc: 'pc',
} as const;

export type Machine = (typeof Machine)[keyof typeof Machine];

const USUAL_FOLDER = 'minomarkt-final-round';

const Names = z
    .string()
    .default(Machine.Mac)
    .transform((names) => names.split(',').map((name) => name.trim()))
    .pipe(z.array(z.enum(Machine)).min(1));

const MachineSettings = z
    .object({
        FINAL_ROUND_MACHINES: Names,
        FINAL_ROUND_PC: z
            .string()
            .regex(/^\w[\w.-]*@\w[\w.-]*$/)
            .optional(),
        FINAL_ROUND_PC_FOLDER: z
            .string()
            .regex(/^\w[\w-]*$/)
            .default(USUAL_FOLDER),
    })
    .refine(
        (settings) =>
            !settings.FINAL_ROUND_MACHINES.includes(Machine.Pc) ||
            settings.FINAL_ROUND_PC !== undefined,
        {
            error: 'Zet FINAL_ROUND_PC=<gebruiker>@<adres> in shop/.env.local, of laat de ronde alleen op de Mac draaien met FINAL_ROUND_MACHINES=mac.',
        },
    );

export interface RoundMachines {
    readonly names: readonly Machine[];
    readonly pcAddress: string;
    readonly pcFolder: string;
}

export function readMachines(
    settings: Readonly<Record<string, string | undefined>>,
): RoundMachines {
    const read = MachineSettings.safeParse(settings);
    if (!read.success) {
        throw new Error(
            read.error.issues.map(({ message }) => message).join('\n'),
        );
    }
    return {
        names: [...new Set(read.data.FINAL_ROUND_MACHINES)],
        pcAddress: read.data.FINAL_ROUND_PC ?? '',
        pcFolder: read.data.FINAL_ROUND_PC_FOLDER,
    };
}
