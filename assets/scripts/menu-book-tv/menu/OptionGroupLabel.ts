export enum OptionGroupLabel {
    Size = 'Formaat',
    Style = 'Stijl',
    BaseSauce = 'Bodemsaus',
    Glaze = 'Glazuur',
}

export const PIZZA_FACT_GROUPS = [
    OptionGroupLabel.Style,
    OptionGroupLabel.BaseSauce,
] as const;
