<?php

declare(strict_types=1);

namespace App\Homepage;

use App\Helpers\HtmlText;

final readonly class HomeBlock
{
    /**
     * @param array<array-key, mixed> $data
     */
    public function __construct(
        public string $name,
        private array $data,
    ) {
    }

    public function text(string $field): string
    {
        $value = $this->data[$field] ?? '';

        return is_scalar($value) ? HtmlText::plain((string) $value) : '';
    }

    /**
     * @return array<array-key, mixed>
     */
    public function values(string $field): array
    {
        $value = $this->data[$field] ?? [];

        return is_array($value) ? $value : [];
    }

    public function link(string $field): HomeLink
    {
        $value = $this->values($field);
        $title = $value['title'] ?? '';
        $url = $value['url'] ?? '';

        return new HomeLink(is_string($title) ? $title : '', is_string($url) ? $url : '');
    }

    /**
     * @return list<array<string, string>>
     */
    public function rows(string $repeater, string ...$fields): array
    {
        $rows = [];
        for ($index = 0, $count = (int) $this->text($repeater); $index < $count; $index++) {
            $row = [];
            foreach ($fields as $field) {
                $row[$field] = $this->text(sprintf('%s_%d_%s', $repeater, $index, $field));
            }
            $rows[] = $row;
        }

        return $rows;
    }
}
