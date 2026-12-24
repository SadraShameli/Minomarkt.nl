<?php

declare(strict_types=1);

namespace App\Core\Config\Section;

use App\Core\Config\SavedOptions;

final readonly class BundleHubOptions
{
    public const string PREFIX = 'bundle_hub_';

    public const string TITLE = self::PREFIX . 'title';

    public const string TEXT = self::PREFIX . 'text';

    public const string DESCRIPTION = self::PREFIX . 'description';

    public const string BUNDLE = self::PREFIX . 'bundle';

    public function __construct(private SavedOptions $data)
    {
    }

    public function title(): string
    {
        return $this->text(self::TITLE) ?? '';
    }

    public function intro(): ?string
    {
        return $this->text(self::TEXT);
    }

    public function description(): string
    {
        return $this->text(self::DESCRIPTION) ?? '';
    }

    public function bundleId(): int
    {
        $value = $this->data[self::BUNDLE] ?? 0;

        return is_numeric($value) ? (int) $value : 0;
    }

    private function text(string $field): ?string
    {
        $value = $this->data[$field] ?? null;

        return is_string($value) ? trim($value) : null;
    }
}
