<?php

declare(strict_types=1);

namespace App\Legal;

use Dom\Element;
use Dom\HTMLDocument;

final readonly class CookieTable
{
    /**
     * @param list<CookieRow> $described
     * @param list<CookieRow> $undescribed
     */
    private function __construct(
        public string $title,
        public string $nameLabel,
        public string $retentionLabel,
        public string $purposeLabel,
        public array $described,
        public array $undescribed,
    ) {
    }

    public static function parse(string $html): ?self
    {
        $document = HTMLDocument::createFromString($html, LIBXML_NOERROR, 'UTF-8');
        $title = self::contents($document, '.purpose > h4');
        $names = self::contents($document, '.name');
        $retentions = self::contents($document, '.retention');
        $purposes = self::contents($document, '.function');
        $labels = [
            ...array_slice(self::contents($document, '.name-header > h5'), 0, 1),
            ...array_slice(self::contents($document, '.retention-header > h5'), 0, 1),
            ...array_slice(self::contents($document, '.function-header > h5'), 0, 1),
        ];
        if (count($title) !== 1 || count($labels) !== 3 || $names === []
            || count($names) !== count($retentions) || count($names) !== count($purposes)) {
            return null;
        }

        $rows = array_map(
            static fn (string $name, string $retention, string $purpose): CookieRow => new CookieRow($name, $retention, $purpose),
            $names,
            $retentions,
            $purposes,
        );

        return new self(
            $title[0],
            $labels[0],
            $labels[1],
            $labels[2],
            array_values(array_filter($rows, static fn (CookieRow $row): bool => $row->isDescribed())),
            array_values(array_filter($rows, static fn (CookieRow $row): bool => !$row->isDescribed())),
        );
    }

    /**
     * @return list<string>
     */
    private static function contents(HTMLDocument $document, string $selector): array
    {
        return array_map(
            static fn (Element $element): string => trim($element->innerHTML),
            array_values(iterator_to_array($document->querySelectorAll($selector))),
        );
    }
}
