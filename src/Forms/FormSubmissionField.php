<?php

declare(strict_types=1);

namespace App\Forms;

final readonly class FormSubmissionField
{
    public function __construct(
        public FormField $field,
        public string $value,
    ) {
    }

    public function label(): string
    {
        return $this->field->label;
    }

    public function isParagraph(): bool
    {
        return $this->field->control === FormControl::Textarea;
    }
}
