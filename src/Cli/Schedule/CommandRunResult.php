<?php

declare(strict_types=1);

namespace App\Cli\Schedule;

final readonly class CommandRunResult
{
    private const int UNKNOWN_EXIT_CODE = 1;

    private function __construct(
        public string $stdout,
        public string $stderr,
        public int $exitCode,
    ) {
    }

    public static function fromRunCommand(mixed $result): self
    {
        if (!is_object($result)) {
            return new self('', 'WP-CLI returned no run result', self::UNKNOWN_EXIT_CODE);
        }

        $stdout = property_exists($result, 'stdout') && is_string($result->stdout) ? $result->stdout : '';
        $stderr = property_exists($result, 'stderr') && is_string($result->stderr) ? $result->stderr : '';
        $exitCode = property_exists($result, 'return_code') && is_int($result->return_code) ? $result->return_code : self::UNKNOWN_EXIT_CODE;

        return new self($stdout, $stderr, $exitCode);
    }

    public function succeeded(): bool
    {
        return $this->exitCode === 0;
    }

    public static function failed(\Throwable $error): self
    {
        return new self('', $error->getMessage(), self::UNKNOWN_EXIT_CODE);
    }
}
