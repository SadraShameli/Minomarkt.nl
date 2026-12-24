<?php

declare(strict_types=1);

namespace App\Deployment\ContentUpgrade;

use App\Pages\PageBlock;
use App\ThirdParty\ACF\Base\BaseBlock;

/**
 * @phpstan-import-type ParsedBlock from PageBlock
 */
final class BlockDraft
{
    /** @var array<array-key, mixed> */
    private array $data;

    /**
     * @param class-string<BaseBlock> $type
     * @param ParsedBlock $source
     */
    public function __construct(
        public readonly int $index,
        private readonly string $type,
        private readonly array $source,
    ) {
        $data = $source['attrs']['data'] ?? null;
        if (!is_array($data)) {
            throw new \RuntimeException(sprintf('The block "%s" has no content.', $type::$blockTitle));
        }
        $this->data = $data;
    }

    public function knows(string $field): bool
    {
        return array_key_exists('_' . $field, $this->data);
    }

    public function text(string $field): string
    {
        $value = $this->data[$field] ?? '';

        return is_scalar($value) ? (string) $value : '';
    }

    /**
     * @param string|list<string> $value
     */
    public function fill(string $field, string|array $value): self
    {
        return $this->knows($field) ? $this : $this->set($field, $value);
    }

    /**
     * @param string|list<string> $value
     */
    public function set(string $field, string|array $value): self
    {
        $this->write($field, $field, $value);

        return $this;
    }

    /**
     * @param list<array<string, string>> $rows
     */
    public function setRows(string $repeater, array $rows): self
    {
        foreach ($rows as $index => $row) {
            foreach ($row as $field => $value) {
                $this->write(sprintf('%s_%d_%s', $repeater, $index, $field), $repeater . '_' . $field, $value);
            }
        }
        $this->write($repeater, $repeater, count($rows));

        return $this;
    }

    /**
     * @return ParsedBlock
     */
    public function source(): array
    {
        $source = $this->source;
        $source['attrs']['data'] = $this->data;

        return $source;
    }

    /**
     * @param string|int|list<string> $value
     */
    private function write(string $name, string $path, string|int|array $value): void
    {
        $this->data[$name] = $value;
        $this->data['_' . $name] = $this->type::fieldKey($path);
    }
}
