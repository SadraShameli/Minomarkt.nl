export type TextAreaFieldProps = {
	value: string;
	label: string;
	placeholder: string;
	maxLength: number;
	saveText: string;
	isDisabled?: boolean;
	onSave: (value: string) => Promise<unknown>;
};
