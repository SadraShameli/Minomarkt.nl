<?php

declare(strict_types=1);

namespace App\Consent;

final readonly class ConsentChoice
{
    public const string COOKIE = 'mino_consent';

    public const string MAP_COOKIE = 'mino_map';

    public const int VERSION = 1;

    public const string SEPARATOR = '.';

    /**
     * @param list<string> $allowed
     */
    private function __construct(
        private bool $isMade,
        private array $allowed,
    ) {
    }

    public static function ofVisitor(): self
    {
        $cookie = $_COOKIE[self::COOKIE] ?? null;
        $parts = is_string($cookie) ? explode(self::SEPARATOR, wp_unslash($cookie)) : [];
        $isMade = array_shift($parts) === (string) self::VERSION;

        return new self($isMade, $isMade ? $parts : []);
    }

    public function allows(ConsentKind $kind): bool
    {
        return $kind->isAlwaysOn() || in_array($kind->value, $this->allowed, true);
    }

    public function refuses(ConsentKind $kind): bool
    {
        return $this->isMade && !$this->allows($kind);
    }
}
