<?php

declare(strict_types=1);

namespace App\Admin\Interaction;

use App\Admin\Action\DateArgument;

final readonly class FormField
{
    public const MAX_LABEL_LENGTH = 45;

    public const MAX_PLACEHOLDER_LENGTH = 64;

    private const DATE_FORMAT = 'Y-m-d';

    /** @var list<string> */
    private const SKIP_WORDS = ['-', 'geen', 'leeg', 'nee', 'overslaan', 'nvt'];

    /** @var list<string> */
    private const YES_WORDS = ['ja', 'j', 'yes', 'y', '1', 'true'];

    /** @var list<string> */
    private const NO_WORDS = ['nee', 'n', 'no', '0', 'false'];

    private const INTEGER_PATTERN = '/^[+-]?\d{1,9}$/';

    private const MONEY_PATTERN = '/^€?\s*(\d{1,7})(?:[.,](\d{1,2}))?$/u';

    private const PERCENTAGE_PATTERN = '/^(\d{1,3})(?:[.,](\d{1,2}))?\s*%$/';

    /**
     * @param list<FormFieldChoice> $choices
     */
    public function __construct(
        public string $key,
        public string $label,
        public FormFieldType $type,
        public bool $required,
        public array $choices = [],
        public ?int $maxLength = null,
        public string $placeholder = '',
    ) {
        $length = mb_strlen($label);
        if ($key === '' || $length < 1 || $length > self::MAX_LABEL_LENGTH) {
            throw new \InvalidArgumentException(sprintf('Form field "%s" needs a key and a label of 1 to %d characters.', $key, self::MAX_LABEL_LENGTH));
        }

        if ($type === FormFieldType::Choice && $choices === []) {
            throw new \InvalidArgumentException(sprintf('Choice field "%s" needs at least one choice.', $key));
        }

        if (mb_strlen($placeholder) > self::MAX_PLACEHOLDER_LENGTH) {
            throw new \InvalidArgumentException(sprintf('Form field "%s" has a placeholder over %d characters.', $key, self::MAX_PLACEHOLDER_LENGTH));
        }
    }

    public function normalize(string $raw): ?string
    {
        $value = trim($raw);
        $lower = mb_strtolower($value);

        if ($this->type !== FormFieldType::Boolean && ($value === '' || in_array($lower, self::SKIP_WORDS, true))) {
            return $this->required ? null : '';
        }

        return match ($this->type) {
            FormFieldType::Text => $this->maxLength === null || mb_strlen($value) <= $this->maxLength ? $value : null,
            FormFieldType::Integer => preg_match(self::INTEGER_PATTERN, $value) === 1 ? (string) (int) $value : null,
            FormFieldType::Money => self::money($value),
            FormFieldType::Discount => self::percentage($value) ?? self::money($value),
            FormFieldType::Date => DateArgument::date($value)?->format(self::DATE_FORMAT),
            FormFieldType::Time => self::time($value),
            FormFieldType::Choice => $this->choice($lower),
            FormFieldType::Boolean => $this->boolean($lower),
        };
    }

    public function hint(): string
    {
        return match ($this->type) {
            FormFieldType::Text => $this->maxLength !== null
                ? sprintf(__('tekst van maximaal %d tekens', 'minomarkt'), $this->maxLength)
                : __('tekst', 'minomarkt'),
            FormFieldType::Integer => __('een heel getal, bijv. 50 of -20', 'minomarkt'),
            FormFieldType::Money => __('een bedrag, bijv. 7,50', 'minomarkt'),
            FormFieldType::Discount => __('een percentage of bedrag, bijv. 10% of 7,50', 'minomarkt'),
            FormFieldType::Date => __('een datum, bijv. 31-12, 2026-12-31 of morgen', 'minomarkt'),
            FormFieldType::Time => __('een tijd, bijv. 17:30', 'minomarkt'),
            FormFieldType::Choice => implode(' / ', array_map(static fn (FormFieldChoice $choice): string => $choice->label, $this->choices)),
            FormFieldType::Boolean => __('ja of nee', 'minomarkt'),
        };
    }

    private static function money(string $value): ?string
    {
        if (preg_match(self::MONEY_PATTERN, $value, $matches) !== 1) {
            return null;
        }

        return sprintf('%d.%02d', (int) $matches[1], (int) str_pad($matches[2] ?? '', 2, '0'));
    }

    private static function percentage(string $value): ?string
    {
        if (preg_match(self::PERCENTAGE_PATTERN, $value, $matches) !== 1) {
            return null;
        }

        $decimals = rtrim($matches[2] ?? '', '0');

        return (int) $matches[1] . ($decimals !== '' ? '.' . $decimals : '') . '%';
    }

    private static function time(string $value): ?string
    {
        $minutes = DateArgument::minutes($value);

        return $minutes !== null ? sprintf('%02d:%02d', intdiv($minutes, 60), $minutes % 60) : null;
    }

    private function choice(string $lower): ?string
    {
        foreach ($this->choices as $choice) {
            if ($lower === mb_strtolower($choice->value) || $lower === mb_strtolower($choice->label)) {
                return $choice->value;
            }
        }

        return null;
    }

    private function boolean(string $lower): ?string
    {
        return match (true) {
            in_array($lower, self::YES_WORDS, true) => '1',
            in_array($lower, self::NO_WORDS, true) => '0',
            default => $this->required ? null : ($lower === '' || in_array($lower, self::SKIP_WORDS, true) ? '' : null),
        };
    }
}
