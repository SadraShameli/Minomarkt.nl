<?php

declare(strict_types=1);

namespace App\Profiling;

final readonly class ProfileLimits
{
    private const string FILES_VARIABLE = 'MINO_PROFILE_MAX_FILES';

    private const string MEGABYTES_VARIABLE = 'MINO_PROFILE_MAX_MB';

    private const string DAYS_VARIABLE = 'MINO_PROFILE_KEEP_DAYS';

    private const int DEFAULT_FILES = 500;

    private const int DEFAULT_MEGABYTES = 50;

    private const int DEFAULT_DAYS = 14;

    private const int BYTES_PER_MEGABYTE = 1048576;

    public function __construct(public int $files, public int $bytes, public int $keepDays)
    {
    }

    public static function fromEnvironment(): self
    {
        return new self(
            self::positive(self::FILES_VARIABLE, self::DEFAULT_FILES),
            self::positive(self::MEGABYTES_VARIABLE, self::DEFAULT_MEGABYTES) * self::BYTES_PER_MEGABYTE,
            self::positive(self::DAYS_VARIABLE, self::DEFAULT_DAYS),
        );
    }

    private static function positive(string $variable, int $default): int
    {
        $value = filter_var(getenv($variable), FILTER_VALIDATE_INT, ['options' => ['min_range' => 1]]);

        return is_int($value) ? $value : $default;
    }
}
