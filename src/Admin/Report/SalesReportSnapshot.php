<?php

declare(strict_types=1);

namespace App\Admin\Report;

use App\Admin\Actor\ActorIdentity;
use App\Admin\Actor\AdminRole;
use App\Admin\Interaction\OpaqueArgumentStore;
use App\Admin\Screen\Icon;
use App\Admin\Screen\ScreenSection;
use App\Admin\Screen\TextSpan;
use App\Helpers\HtmlText;

final readonly class SalesReportSnapshot
{
    /** @param list<DocumentLine> $lines */
    private function __construct(
        private string $actorKey,
        private AdminRole $minimum,
        public string $title,
        public int $createdAt,
        public array $lines,
    ) {
    }

    /** @param list<ScreenSection> $sections */
    public static function capture(ActorIdentity $actor, AdminRole $minimum, string $title, int $createdAt, array $sections): self
    {
        $icons = array_map(static fn (Icon $icon): string => $icon->glyph(), Icon::cases());
        $lines = [];
        foreach ($sections as $section) {
            if ($section->heading !== null && $section->heading !== '') {
                $lines[] = new DocumentLine($section->heading, DocumentLineKind::Heading);
            }
            foreach ($section->lines as $line) {
                $text = implode('', array_map(static fn (TextSpan $span): string => $span->text, $line->spans));
                $text = trim(str_replace([...$icons, '█'], '', $text));
                if ($text !== '') {
                    $lines[] = new DocumentLine($text);
                }
            }
        }

        return new self($actor->key(), $minimum, $title, $createdAt, $lines);
    }

    public function store(): ?string
    {
        $json = wp_json_encode([
            'actor' => $this->actorKey,
            'minimum' => $this->minimum->value,
            'title' => $this->title,
            'createdAt' => $this->createdAt,
            'lines' => array_map(static fn (DocumentLine $line): array => [$line->text, $line->kind === DocumentLineKind::Heading], $this->lines),
        ]);

        return is_string($json) ? OpaqueArgumentStore::put($json) : null;
    }

    public function document(): ReportDocument
    {
        [$title, $period] = array_pad(explode(' · ', $this->title, 2), 2, '');

        return new ReportDocument(
            style: DocumentStyle::Sales,
            brand: HtmlText::plain((string) get_bloginfo('name')),
            title: $title,
            subtitle: $period,
            stamp: sprintf(__('Opgesteld op %s', 'minomarkt'), wp_date('j M Y H:i', $this->createdAt)),
            filenameStem: 'mino-' . $this->title,
            lines: $this->lines,
        );
    }

    public static function load(string $token, ActorIdentity $actor): ?self
    {
        $raw = OpaqueArgumentStore::get($token);
        $data = $raw !== null ? json_decode($raw, true) : null;
        if (!is_array($data) || !is_string($data['actor'] ?? null) || !hash_equals($data['actor'], $actor->key())) {
            return null;
        }

        $minimum = is_string($data['minimum'] ?? null) ? AdminRole::tryFrom($data['minimum']) : null;
        if ($minimum === null || $actor->role?->atLeast($minimum) !== true
            || !is_string($data['title'] ?? null) || !is_int($data['createdAt'] ?? null) || !is_array($data['lines'] ?? null)
        ) {
            return null;
        }

        $lines = [];
        foreach ($data['lines'] as $line) {
            if (!is_array($line) || !is_string($line[0] ?? null) || !is_bool($line[1] ?? null)) {
                return null;
            }
            $lines[] = new DocumentLine($line[0], $line[1] ? DocumentLineKind::Heading : DocumentLineKind::Text);
        }

        return new self($data['actor'], $minimum, $data['title'], $data['createdAt'], $lines);
    }
}
