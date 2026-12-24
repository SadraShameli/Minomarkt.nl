<?php

declare(strict_types=1);

namespace App\Pages;

use App\Addresses\CurrentAddress;
use App\Helpers\HtmlText;
use Timber\Image;
use Timber\Timber;

abstract readonly class FieldReader
{
    /**
     * @param array<array-key, mixed> $data
     */
    protected function __construct(
        private array $data,
        private string $prefix = '',
    ) {
    }

    public function text(string $field): string
    {
        return HtmlText::plain($this->raw($field));
    }

    public function html(string $field): string
    {
        return (string) apply_filters('acf_the_content', $this->raw($field));
    }

    public function isOn(string $field): bool
    {
        return (bool) $this->raw($field);
    }

    /**
     * @return array<array-key, mixed>
     */
    public function values(string $field): array
    {
        $value = $this->value($field);

        return is_array($value) ? $value : [];
    }

    public function link(string $field): PageLink
    {
        $value = $this->values($field);
        $title = $value['title'] ?? '';
        $url = $value['url'] ?? '';
        $target = $value['target'] ?? '';

        return new PageLink(is_string($title) ? $title : '', is_string($url) ? CurrentAddress::of($url) : '', is_string($target) ? $target : '');
    }

    public function image(string $field): ?Image
    {
        return self::imageOf($this->raw($field));
    }

    /**
     * @return list<Image>
     */
    public function images(string $field): array
    {
        return array_values(array_filter(array_map(self::imageOf(...), $this->values($field))));
    }

    /**
     * @return list<PageRow>
     */
    public function rows(string $repeater): array
    {
        $rows = [];
        for ($index = 0, $count = (int) $this->raw($repeater); $index < $count; $index++) {
            $rows[] = new PageRow($this->data, sprintf('%s%s_%d_', $this->prefix, $repeater, $index));
        }

        return $rows;
    }

    private static function imageOf(mixed $id): ?Image
    {
        return is_numeric($id) && (int) $id > 0 ? Timber::get_image((int) $id) : null;
    }

    private function raw(string $field): string
    {
        $value = $this->value($field);

        return is_scalar($value) ? (string) $value : '';
    }

    private function value(string $field): mixed
    {
        return $this->data[$this->prefix . $field] ?? null;
    }
}
