export enum OptionGroupLabel {
    Size = 'Formaat',
    Style = 'Stijl',
    BaseSauce = 'Bodemsaus',
    Glaze = 'Glazuur',
    Side = 'Patat of rijst',
}

export const PIZZA_FACT_GROUPS = [
    OptionGroupLabel.Style,
    OptionGroupLabel.BaseSauce,
] as const;
