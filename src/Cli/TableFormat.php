<?php

declare(strict_types=1);

namespace App\Cli;

enum TableFormat: string
{
    case Table = 'table';

    case Csv = 'csv';

    case Json = 'json';

    private const FLAG = 'format';

    /**
     * @param array<string, string|bool> $assoc
     */
    public static function fromAssoc(array $assoc): ?self
    {
        $raw = (string) \WP_CLI\Utils\get_flag_value($assoc, self::FLAG, self::Table->value);
        $format = self::tryFrom($raw);

        if ($format === null) {
            \WP_CLI::error(sprintf(
                'Onbekend --format "%s". Kies %s.',
                $raw,
                implode(', ', array_map(static fn (self $option): string => $option->value, self::cases())),
            ));

            return null;
        }

        return $format;
    }

    public function isHumanReadable(): bool
    {
        return $this === self::Table;
    }

    /**
     * @param list<array<string, int|string>> $rows
     * @param list<string>                    $columns
     */
    public function print(array $rows, array $columns): void
    {
        \WP_CLI\Utils\format_items($this->value, $rows, $columns);
    }
}
