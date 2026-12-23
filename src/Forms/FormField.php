<?php

declare(strict_types=1);

namespace App\Forms;

use App\ThirdParty\GravityForms\FormDateFormat;

final readonly class FormField
{
    /**
     * @param array<string, string> $choices
     */
    public function __construct(
        public int $id,
        public string $elementId,
        public FormControl $control,
        public string $label,
        public bool $isRequired,
        public bool $isWide,
        public string $placeholder,
        public string $hint,
        public string $autocomplete,
        public string $minimum,
        public string $maximum,
        public ?FormDateFormat $dateFormat,
        public array $choices,
        public string $consentHtml,
        public string $value,
        public string $error,
    ) {
    }

    public function name(): string
    {
        return sprintf('%s[%d]', FormRequest::VALUES, $this->id);
    }

    public function requiredMessage(): string
    {
        return match ($this->control) {
            FormControl::Consent => __('Ga akkoord om verder te gaan.', 'minomarkt'),
            FormControl::Email => $this->control->invalidMessage(''),
            default => sprintf(__('%s is een verplicht veld.', 'minomarkt'), $this->label),
        };
    }

    public function invalidMessage(): string
    {
        return $this->control->invalidMessage($this->minimum);
    }
}
