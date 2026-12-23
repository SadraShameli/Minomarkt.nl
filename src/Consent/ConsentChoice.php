<?php

declare(strict_types=1);

namespace App\Consent;

final readonly class ConsentChoice
{
    public const string COOKIE = 'mino_consent';

    public const string MAP_COOKIE = 'mino_map';

    public const int VERSION = 1;

    public const string SEPARATOR = '.';

    public const string EARLIER_COOKIE = 'cmplz_statistics';

    public const string EARLIER_REFUSAL = 'deny';

    /**
     * @param list<string> $allowed
     */
    private function __construct(
        private bool $isMade,
        private array $allowed,
        private bool $wasRefused,
    ) {
    }

    public static function ofVisitor(): self
    {
        $cookie = $_COOKIE[self::COOKIE] ?? null;
        $parts = is_string($cookie) ? explode(self::SEPARATOR, wp_unslash($cookie)) : [];
        $isMade = array_shift($parts) === (string) self::VERSION;

        return new self($isMade, $isMade ? $parts : [], ($_COOKIE[self::EARLIER_COOKIE] ?? null) === self::EARLIER_REFUSAL);
    }

    public function allows(ConsentKind $kind): bool
    {
        return $kind->isAlwaysOn() || in_array($kind->value, $this->allowed, true);
    }

    public function refuses(ConsentKind $kind): bool
    {
        return $this->isMade ? !$this->allows($kind) : $this->wasRefused && $kind === ConsentKind::Statistics;
    }
}
