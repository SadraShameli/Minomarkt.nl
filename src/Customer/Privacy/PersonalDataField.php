<?php

declare(strict_types=1);

namespace App\Customer\Privacy;

final readonly class PersonalDataField
{
    public function __construct(
        public string $name,
        public string $value,
    ) {
    }

    public static function date(string $name, string $localDateTime): self
    {
        $parsed = \DateTimeImmutable::createFromFormat('Y-m-d H:i:s', $localDateTime, wp_timezone());

        return new self(
            $name,
            $parsed === false ? $localDateTime : (string) wp_date('j F Y · H:i', $parsed->getTimestamp()),
        );
    }
}
