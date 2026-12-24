<?php

declare(strict_types=1);

namespace App\ThirdParty\Notifications\Emails\Reading;

use Dom\Element;
use Dom\HTMLDocument;
use Dom\Node;
use Dom\Text;

final class HtmlMailReader implements MailReader
{
    public const string BRANDED_ATTRIBUTE = 'data-mino-mail-part';

    private const array SKIPPED = ['head', 'style', 'script', 'title', 'template', 'img', 'svg', 'hr'];

    private const array INLINE = ['a', 'abbr', 'b', 'bdi', 'code', 'del', 'em', 'font', 'i', 'ins', 'label', 'small', 'span', 'strong', 'sub', 'sup', 'time', 'u'];

    private const array EMPHASIS = ['b' => 'strong', 'strong' => 'strong', 'em' => 'em', 'i' => 'em', 'del' => 'del'];

    private const string BLOCK_CONTENT = 'table,div,p,h1,h2,h3,h4,h5,h6,ul,ol,blockquote,[' . self::BRANDED_ATTRIBUTE . ']';

    private const string NO_DATA_CELL = 'table,h1,h2,h3,h4,h5,h6,ul,ol,a';

    private const string HIDDEN = '/display\s*:\s*none|visibility\s*:\s*hidden|max-height\s*:\s*0/i';

    private const string BLOCK_STYLE = '/display\s*:\s*block/i';

    private const string BUTTON_NAME = '/\b(?:button|btn)\b|_button\b/i';

    private const string FILLED = '/background(?:-color)?\s*:\s*(?!transparent|none|inherit|#fff(?:fff)?\b|white)/i';

    private const string FIGURE = '/^[+\-]?[\d.,]+(?:\s?(?:%|[KMGT]?B|[KM]))?$/i';

    private const string LINE_BREAK = '<br>';

    private const string PARAGRAPH_BREAK = '/(?:\s*<br>\s*){2,}/';

    private const string EDGE_BREAKS = '/^(?:\s|<br>)+|(?:\s|<br>)+$/';

    private const string SPACES = '/[\s\x{00A0}\x{200B}\x{FEFF}]+/u';

    /** @var list<MailBlock> */
    private array $blocks = [];

    private string $inline = '';

    private string $heading = '';

    private string $subject = '';

    public function read(string $message, string $subject): MailContent
    {
        $this->blocks = [];
        $this->inline = '';
        $this->heading = '';
        $this->subject = $subject;

        $body = HTMLDocument::createFromString($message, LIBXML_NOERROR, 'UTF-8')->body;
        if ($body !== null) {
            $this->readChildren($body);
        }

        return MailContent::of($this->blocks, $this->heading);
    }

    private function readChildren(Element $parent): void
    {
        foreach ($parent->childNodes as $child) {
            if (self::isInline($child)) {
                $link = $child instanceof Element ? self::loneLink($child) : null;
                if ($link !== null) {
                    $this->add(self::linkBlock($link));
                } else {
                    $this->inline .= self::inlineHtml($child);
                }
            } elseif ($child instanceof Element && !self::isSkipped($child)) {
                $this->flush();
                $this->readBlock($child);
            }
        }
        $this->flush();
    }

    private function readBlock(Element $element): void
    {
        $tag = strtolower($element->localName);

        if ($element->hasAttribute(self::BRANDED_ATTRIBUTE)) {
            $this->add(MailBlock::branded($element->innerHTML));
        } elseif (preg_match('/^h([1-6])$/', $tag, $level) === 1) {
            $this->readHeading(self::text($element), (int) $level[1]);
        } elseif ($tag === 'li') {
            $this->readItem($element);
        } elseif ($tag === 'tr') {
            $this->readRow($element);
        } else {
            $this->readBox($element);
        }
    }

    private function readHeading(string $text, int $level): void
    {
        if (in_array($text, ['', $this->heading, $this->subject], true)) {
            return;
        }
        if ($level === 1 && $this->heading === '') {
            $this->heading = $text;

            return;
        }

        $this->add(match (true) {
            $level <= 3 => MailBlock::heading($text),
            $level <= 5 => MailBlock::subheading($text),
            default => MailBlock::text(esc_html($text)),
        });
    }

    private function readItem(Element $item): void
    {
        $html = '';
        foreach ($item->childNodes as $child) {
            $html .= self::inlineHtml($child);
        }
        $html = self::trimmed($html);
        if ($html !== '') {
            $this->add(MailBlock::item($html));
        }
    }

    private function readRow(Element $row): void
    {
        $cells = [];
        $isData = true;
        foreach ($row->children as $cell) {
            $lines = self::lines($cell);
            if ($lines !== []) {
                $cells[] = $lines;
                $isData = $isData && $cell->querySelector(self::NO_DATA_CELL) === null;
            }
        }

        if ($isData && count($cells) > 1) {
            $label = array_shift($cells);
            $figure = count($label) === 2 && preg_match(self::FIGURE, $label[1]) === 1 ? array_pop($label) : null;
            $values = implode(' · ', array_map(self::stacked(...), $cells));
            $this->add(MailBlock::row(self::stacked($label), $figure !== null ? $figure . ' (' . $values . ')' : $values));
        } else {
            $this->readChildren($row);
        }
    }

    private function readBox(Element $box): void
    {
        $lines = $box->querySelector(self::NO_DATA_CELL) === null ? self::lines($box) : [];
        if (in_array(count($lines), [2, 3], true) && preg_match(self::FIGURE, $lines[1]) === 1) {
            $this->add(MailBlock::row($lines[0], $lines[1] . (isset($lines[2]) ? ' (' . $lines[2] . ')' : '')));
        } else {
            $this->readChildren($box);
        }
    }

    private function add(MailBlock $block): void
    {
        $this->flush();
        $this->blocks[] = $block;
    }

    private function flush(): void
    {
        $inline = $this->inline;
        $this->inline = '';
        foreach (preg_split(self::PARAGRAPH_BREAK, $inline) ?: [] as $paragraph) {
            $html = self::trimmed($paragraph);
            if (trim(wp_strip_all_tags($html)) !== '') {
                $this->blocks[] = MailBlock::text($html);
            }
        }
    }

    private static function inlineHtml(Node $node): string
    {
        if ($node instanceof Text) {
            return esc_html(self::spaced($node->data));
        }
        if (!$node instanceof Element || self::isSkipped($node)) {
            return '';
        }

        $tag = strtolower($node->localName);
        if ($tag === 'br') {
            return self::LINE_BREAK;
        }

        $url = $tag === 'a' ? (string) $node->getAttribute('href') : '';
        if ($url !== '') {
            $label = self::text($node) ?: MailLink::socialName($url);

            return $label !== '' ? MailLink::html($url, esc_html($label)) : '';
        }

        $html = '';
        foreach ($node->childNodes as $child) {
            $html .= self::inlineHtml($child);
        }
        $wrap = self::EMPHASIS[$tag] ?? null;
        if ($wrap !== null && trim($html) !== '') {
            $html = '<' . $wrap . '>' . $html . '</' . $wrap . '>';
        }

        return self::startsNewLine($node, $tag) ? self::LINE_BREAK . $html . self::LINE_BREAK : $html;
    }

    private static function isInline(Node $node): bool
    {
        if (!$node instanceof Element) {
            return $node instanceof Text;
        }

        $tag = strtolower($node->localName);

        return $tag === 'br' || (in_array($tag, self::INLINE, true) && $node->querySelector(self::BLOCK_CONTENT) === null);
    }

    private static function startsNewLine(Element $element, string $tag): bool
    {
        return !in_array($tag, self::INLINE, true) || preg_match(self::BLOCK_STYLE, (string) $element->getAttribute('style')) === 1;
    }

    private static function isSkipped(Element $element): bool
    {
        return in_array(strtolower($element->localName), self::SKIPPED, true)
            || $element->hasAttribute('hidden')
            || preg_match(self::HIDDEN, (string) $element->getAttribute('style')) === 1
            || $element->classList->contains('preheader');
    }

    private static function loneLink(Element $element): ?Element
    {
        $link = strtolower($element->localName) === 'a' ? $element : $element->querySelector('a');
        $isLone = $link !== null
            && (string) $link->getAttribute('href') !== ''
            && self::text($link) !== ''
            && self::text($link) === self::text($element)
            && self::endsLine($element->previousSibling, false)
            && self::endsLine($element->nextSibling, true);

        return $isLone ? $link : null;
    }

    private static function endsLine(?Node $node, bool $forward): bool
    {
        while ($node instanceof Text && trim(self::spaced($node->data)) === '') {
            $node = $forward ? $node->nextSibling : $node->previousSibling;
        }

        return $node === null || !self::isInline($node) || ($node instanceof Element && strtolower($node->localName) === 'br');
    }

    private static function linkBlock(Element $link): MailBlock
    {
        $url = (string) $link->getAttribute('href');

        return self::isButton($link) ? MailBlock::button($url, self::text($link)) : MailBlock::link($url, self::text($link));
    }

    private static function isButton(Element $link): bool
    {
        if (preg_match(self::BUTTON_NAME, $link->className . ' ' . $link->id) === 1) {
            return true;
        }

        $parent = $link->parentElement;
        $boxes = $parent !== null && self::text($parent) === self::text($link) ? [$link, $parent] : [$link];

        return array_any($boxes, static fn (Element $box): bool => $box->hasAttribute('bgcolor') || preg_match(self::FILLED, (string) $box->getAttribute('style')) === 1);
    }

    /**
     * @return list<string>
     */
    private static function lines(Element $element): array
    {
        $lines = array_map(
            static fn (string $line): string => trim(self::spaced(html_entity_decode(wp_strip_all_tags($line), ENT_QUOTES | ENT_HTML5, 'UTF-8'))),
            explode(self::LINE_BREAK, self::flat($element)),
        );

        return array_values(array_filter($lines, static fn (string $line): bool => $line !== ''));
    }

    private static function flat(Element $element): string
    {
        $flat = '';
        foreach ($element->childNodes as $child) {
            if ($child instanceof Text) {
                $flat .= esc_html(self::spaced($child->data));
            } elseif ($child instanceof Element && !self::isSkipped($child)) {
                $break = self::startsNewLine($child, strtolower($child->localName)) ? self::LINE_BREAK : '';
                $flat .= $break . self::flat($child) . $break;
            }
        }

        return $flat;
    }

    /**
     * @param list<string> $lines
     */
    private static function stacked(array $lines): string
    {
        return implode("\n", $lines);
    }

    private static function text(Element $element): string
    {
        return implode(' ', self::lines($element));
    }

    private static function trimmed(string $html): string
    {
        return (string) preg_replace(self::EDGE_BREAKS, '', self::spaced($html));
    }

    private static function spaced(string $text): string
    {
        return (string) preg_replace(self::SPACES, ' ', $text);
    }
}
