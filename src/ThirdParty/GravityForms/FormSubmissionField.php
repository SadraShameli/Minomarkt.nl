<?php

declare(strict_types=1);

namespace App\ThirdParty\GravityForms;

final readonly class FormSubmissionField
{
    public function __construct(
        public string $label,
        public string $value,
        public FormFieldKind $kind,
    ) {
    }

    public function displayValue(): string
    {
        if ($this->kind !== FormFieldKind::FileUpload) {
            return $this->value;
        }

        $count = count(array_filter(
            array_map('trim', explode("\n", $this->value)),
            static fn (string $line): bool => $line !== '',
        ));

        return sprintf(_n('%d bestand, zie wp-admin', '%d bestanden, zie wp-admin', $count, 'minomarkt'), $count);
    }
}
