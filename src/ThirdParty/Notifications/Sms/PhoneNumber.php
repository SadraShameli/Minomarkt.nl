<?php

declare(strict_types=1);

namespace App\ThirdParty\Notifications\Sms;

final readonly class PhoneNumber
{
    public const string INPUT_PATTERN = '(?=(?:\D*\d){10}|\D*0(?:\D*\d){8})\s*\+?[0-9\s\(\)\.\/\-]+';

    private const COUNTRY_CODE = '31';

    private const MIN_DIGITS = 10;

    private const MAX_DIGITS = 15;

    private function __construct(private string $digits)
    {
    }

    public static function invalidMessage(): string
    {
        return __('Vul een geldig telefoonnummer in.', 'minomarkt');
    }

    public static function isInvalid(string $input): bool
    {
        return trim($input) !== '' && self::fromInput($input) === null;
    }

    public static function fromInput(string $input): ?self
    {
        $raw = trim($input);
        if (preg_match('/^\+?[0-9\s().\/-]+$/', $raw) !== 1) {
            return null;
        }

        $digits = preg_replace('/\D/', '', str_replace('(0)', '', $raw)) ?? '';

        if (!str_starts_with($raw, '+')) {
            $digits = match (true) {
                str_starts_with($digits, '00') => substr($digits, 2),
                str_starts_with($digits, '0') => self::COUNTRY_CODE . substr($digits, 1),
                default => $digits,
            };
        }

        if (str_starts_with($digits, self::COUNTRY_CODE . '0')) {
            $digits = self::COUNTRY_CODE . substr($digits, strlen(self::COUNTRY_CODE) + 1);
        }

        $length = strlen($digits);
        if ($length < self::MIN_DIGITS || $length > self::MAX_DIGITS || str_starts_with($digits, '0')) {
            return null;
        }

        return new self($digits);
    }

    public function e164(): string
    {
        return '+' . $this->digits;
    }

    public function matchingPattern(): string
    {
        $variants = [$this->digits, '00' . $this->digits];
        if (str_starts_with($this->digits, self::COUNTRY_CODE)) {
            $subscriber = substr($this->digits, strlen(self::COUNTRY_CODE));
            $variants[] = '0' . $subscriber;
            $variants[] = self::COUNTRY_CODE . '0' . $subscriber;
            $variants[] = '00' . self::COUNTRY_CODE . '0' . $subscriber;
        }

        $separators = '[[:space:]()./+-]*';
        $patterns = array_map(static fn (string $digits): string => implode($separators, str_split($digits)), $variants);

        return '^' . $separators . '(' . implode('|', $patterns) . ')' . $separators . '$';
    }
}
