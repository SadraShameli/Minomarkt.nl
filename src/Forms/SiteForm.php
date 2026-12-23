<?php

declare(strict_types=1);

namespace App\Forms;

final readonly class SiteForm
{
    /**
     * @param list<FormField> $fields
     */
    public function __construct(
        public int $id,
        public array $fields,
        public string $button,
        public bool $isInline,
        public ?FormOutcome $outcome,
    ) {
    }

    public function elementId(): string
    {
        return 'mino-form-' . $this->id;
    }

    public function proof(): string
    {
        return FormRequest::proof($this->id);
    }

    public function isSent(): bool
    {
        return $this->outcome?->status === FormOutcomeStatus::Sent;
    }

    public function field(FormControl $control): ?FormField
    {
        return array_find($this->fields, static fn (FormField $field): bool => $field->control === $control);
    }
}
