<?php

declare(strict_types=1);

namespace App\Legal;

final readonly class LegalHeadings
{
    private const string SECTION_TAG = 'H2';

    private const string TOPIC_TAG = 'H3';

    private const string CONSENT_CONTAINER = 'cmplz-manage-consent-container';

    /**
     * @param array<int, LegalSection> $sections
     */
    private function __construct(
        public array $sections,
        public ?LegalSection $consent,
        private ?int $consentPosition,
    ) {
    }

    public static function read(string $html): self
    {
        $processor = new \WP_HTML_Tag_Processor($html);
        $sections = [];
        $used = [];
        $position = -1;
        $topic = null;
        $consent = null;
        $consentPosition = null;

        while ($processor->next_tag()) {
            $tag = $processor->get_tag();
            if ($tag === self::SECTION_TAG || $tag === self::TOPIC_TAG) {
                ++$position;
                $title = self::textUntilClosed($processor, $tag);
                if ($tag === self::TOPIC_TAG) {
                    $topic = $title;
                    continue;
                }
                $section = self::section($title, $used);
                $used[] = $section->id;
                $sections[$position] = $section;
                $topic = null;
            } elseif ($topic !== null && $processor->get_attribute('id') === self::CONSENT_CONTAINER) {
                $consent = self::section($topic, $used);
                $consentPosition = $position;
            }
        }

        return new self($sections, $consent, $consentPosition);
    }

    public function mark(string $html): string
    {
        $processor = new \WP_HTML_Tag_Processor($html);
        $position = -1;
        while ($processor->next_tag()) {
            $tag = $processor->get_tag();
            if ($tag !== self::SECTION_TAG && $tag !== self::TOPIC_TAG) {
                continue;
            }
            ++$position;
            $section = $position === $this->consentPosition ? $this->consent : $this->sections[$position] ?? null;
            if ($section !== null) {
                $processor->set_attribute('id', $section->id);
            }
        }

        return $processor->get_updated_html();
    }

    /**
     * @param list<string> $used
     */
    private static function section(string $title, array $used): LegalSection
    {
        $slug = sanitize_title($title);
        $id = $slug;
        for ($copy = 2; in_array($id, $used, true); ++$copy) {
            $id = $slug . '-' . $copy;
        }

        return new LegalSection($id, $title);
    }

    private static function textUntilClosed(\WP_HTML_Tag_Processor $processor, string $tag): string
    {
        $text = '';
        while ($processor->next_token()) {
            if ($processor->get_tag() === $tag && $processor->is_tag_closer()) {
                break;
            }
            if ($processor->get_token_type() === '#text') {
                $text .= $processor->get_modifiable_text();
            }
        }

        return trim($text);
    }
}
