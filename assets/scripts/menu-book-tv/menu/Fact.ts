export interface FactValue {
    label: string;
    surcharge: string;
}

export interface Fact {
    label: string;
    values: readonly FactValue[];
}
