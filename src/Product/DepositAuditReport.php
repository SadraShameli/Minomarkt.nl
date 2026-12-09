<?php

declare(strict_types=1);

namespace App\Product;

final readonly class DepositAuditReport
{
    private const SEPARATOR = ' · ';

    /**
     * @param list<DepositAuditRow> $rows
     */
    public function __construct(
        public array $rows,
        public string $category,
    ) {
    }

    public function isEmpty(): bool
    {
        return $this->rows === [];
    }

    public function countFor(DepositClass $class): int
    {
        return count(array_filter($this->rows, static fn (DepositAuditRow $row): bool => $row->class === $class));
    }

    public function withDeposit(): int
    {
        return count($this->rows) - $this->countFor(DepositClass::None);
    }

    public function classSummary(): string
    {
        $parts = [];
        foreach (DepositClass::cases() as $class) {
            $count = $this->countFor($class);
            if ($class !== DepositClass::None && $count > 0) {
                $parts[] = sprintf('%d × € %s', $count, number_format_i18n($class->amount(), 2));
            }
        }

        return implode(self::SEPARATOR, $parts);
    }
}
