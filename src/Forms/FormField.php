<?php

declare(strict_types=1);

namespace App\Forms;

use App\Customer\EmailAddress;
use App\Helpers\HtmlText;

final readonly class FormField
{
    public string $autocomplete;

    public string $placeholder;

    /**
     * @param array<string, string> $choices
     */
    public function __construct(
        public int $id,
        public FormControl $control,
        public string $label,
        public bool $isRequired = true,
        public bool $isWide = false,
        string $placeholder = '',
        string $autocomplete = '',
        public ?int $minimum = null,
        public array $choices = [],
        public string $consentHtml = '',
    ) {
        $this->autocomplete = $autocomplete !== '' ? $autocomplete : $control->autocomplete();
        $this->placeholder = $placeholder === '' && $control === FormControl::Date ? __('dd/mm/jjjj', 'minomarkt') : $placeholder;
    }

    public function name(): string
    {
        return sprintf('%s[%d]', FormRequest::VALUES, $this->id);
    }

    public function datePattern(): string
    {
        return $this->control === FormControl::Date ? FormControl::DATE_PATTERN : '';
    }

    public function requiredMessage(): string
    {
        return match ($this->control) {
            FormControl::Consent => __('Ga akkoord om verder te gaan.', 'minomarkt'),
            FormControl::Email => $this->invalidMessage(),
            default => sprintf(__('%s is een verplicht veld.', 'minomarkt'), $this->label),
        };
    }

    public function invalidMessage(): string
    {
        return match ($this->control) {
            FormControl::Email => __('Vul een geldig e-mailadres in.', 'minomarkt'),
            FormControl::Number => sprintf(__('Vul een getal vanaf %d in.', 'minomarkt'), $this->minimum ?? 0),
            FormControl::Date => __('Vul een datum in als dd/mm/jjjj.', 'minomarkt'),
            FormControl::Time, FormControl::Select => __('Kies iets uit de lijst.', 'minomarkt'),
            default => '',
        };
    }

    public function pastMessage(): string
    {
        return $this->control === FormControl::Date ? __('Kies een datum vanaf vandaag.', 'minomarkt') : '';
    }

    public function error(string $value): string
    {
        return match (true) {
            $value === '' => $this->isRequired ? $this->requiredMessage() : '',
            $this->control === FormControl::Email && EmailAddress::isTooLong($value) => EmailAddress::tooLongMessage(),
            mb_strlen($value) > $this->control->longest() => sprintf(__('Gebruik maximaal %d tekens.', 'minomarkt'), $this->control->longest()),
            !$this->accepts($value) => $this->invalidMessage(),
            $this->control === FormControl::Date && $this->control->stored($value) < current_time('Y-m-d') => $this->pastMessage(),
            default => '',
        };
    }

    public function answer(string $value): string
    {
        return match ($this->control) {
            FormControl::Consent => $value !== '' ? HtmlText::plain($this->consentHtml) : '',
            FormControl::Textarea => sanitize_textarea_field($value),
            default => sanitize_text_field((string) $this->control->stored($value)),
        };
    }

    private function accepts(string $value): bool
    {
        return match ($this->control) {
            FormControl::Email => is_email($value) !== false,
            FormControl::Number => ctype_digit($value) && (int) $value >= ($this->minimum ?? 0),
            FormControl::Date => $this->control->stored($value) !== null,
            FormControl::Time, FormControl::Select => isset($this->choices[$value]),
            default => true,
        };
    }
}
