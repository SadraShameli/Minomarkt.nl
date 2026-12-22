<?php

declare(strict_types=1);

namespace App\ThirdParty\Notifications\Emails\Reading;

final class PlainMailReader implements MailReader
{
    private const string BRACKETED_URL = '/<(https?:\/\/[^\s>]+)>/i';

    private const string PARAGRAPH_BREAK = '/\n[ \t]*(?:\n[ \t]*)+/';

    private const string RULE = '/^[=\-_*~]{3,}$/';

    private const string ITEM = '/^[-*•]\s+(.+)$/u';

    private const string URL_LINE = '/^(.*?)\s*\(?(https?:\/\/\S+?)\)?(?:\s+([^.]+))?$/u';

    private const string LABEL = '/^(\p{Lu}[^\s:,.!?]*(?: [^\s:,.!?]+){0,3}):(?:\s+(.+))?$/u';

    private const string VERSION = '/^(\S+ versie) (\d[\w.\-]*)$/u';

    private const string EMPHASIS_INDENT = '/^(?: {4,}|\t)\S/';

    private const string CONTINUATION = '/^[\p{Ll}\d]/u';

    /** @var list<MailBlock> */
    private array $blocks = [];

    /** @var list<string> */
    private array $text = [];

    private bool $hasButton = false;

    public function read(string $message, string $subject): MailContent
    {
        $this->blocks = [];
        $this->text = [];
        $this->hasButton = false;

        $message = (string) preg_replace(self::BRACKETED_URL, '$1', str_replace(["\r\n", "\r"], "\n", $message));
        foreach (preg_split(self::PARAGRAPH_BREAK, trim($message, "\n")) ?: [] as $paragraph) {
            if (preg_match(self::EMPHASIS_INDENT, $paragraph) === 1 && !str_contains($paragraph, "\n")) {
                $this->blocks[] = MailBlock::text('<strong>' . esc_html(trim($paragraph)) . '</strong>');

                continue;
            }
            $this->readParagraph(array_values(array_filter(array_map(trim(...), explode("\n", $paragraph)), static fn (string $line): bool => $line !== '')));
            $this->flush();
        }

        return MailContent::of($this->blocks);
    }

    /**
     * @param list<string> $lines
     */
    private function readParagraph(array $lines): void
    {
        while ($lines !== []) {
            $line = array_shift($lines);

            if (preg_match(self::RULE, $line) === 1) {
                $title = array_pop($this->text);
                $this->flush();
                if ($title !== null) {
                    $this->blocks[] = MailBlock::heading($title);
                }
            } elseif (preg_match(self::ITEM, $line, $match) === 1) {
                $this->add(MailBlock::item($this->item($match[1])));
            } elseif (preg_match(self::URL_LINE, $line, $match) === 1 && $this->readUrl($match[2], $match[1], $match[3] ?? '')) {
                continue;
            } elseif (preg_match(self::VERSION, $line, $match) === 1) {
                $this->add(MailBlock::row($match[1] . ':', $match[2]));
            } elseif (preg_match(self::LABEL, $line, $match) === 1 && $this->isRow($match[2] ?? '', $lines)) {
                $values = isset($match[2]) ? [$match[2]] : [];
                while (!isset($match[2]) && $lines !== [] && $this->isValue($lines[0])) {
                    $values[] = array_shift($lines);
                }
                if ($values !== []) {
                    $this->add(MailBlock::row($match[1] . ':', implode("\n", $values)));
                }
            } else {
                $this->text[] = $line;
            }
        }
    }

    private function readUrl(string $url, string $before, string $after): bool
    {
        $action = MailAction::fromUrl($url);
        $isLabel = $before !== '' && preg_match(self::LABEL, $before) === 1;
        if ($action === null && !$isLabel && ($before !== '' || $after !== '')) {
            return false;
        }
        if ($action === null && $before === '' && MailLink::isHome($url)) {
            $this->text[] = $url;

            return true;
        }

        if ($before !== '' && !$isLabel) {
            $this->text[] = $before;
        }
        $label = $action?->label() ?? ($isLabel ? rtrim($before, ':') : MailLink::label($url));
        $isButton = !$this->hasButton && $action?->isMain() === true;
        $this->hasButton = $this->hasButton || $isButton;
        $this->add($isButton ? MailBlock::button($url, $label) : MailBlock::link($url, $label));

        return true;
    }

    private function item(string $text): string
    {
        return preg_match(self::URL_LINE, $text, $match) === 1 && $match[1] !== ''
            ? MailLink::html($match[2], esc_html(rtrim($match[1], ' :')))
            : MailLink::inText($text);
    }

    /**
     * @param list<string> $next
     */
    private function isRow(string $value, array $next): bool
    {
        return $value !== '' || ($next !== [] && ($this->isValue($next[0]) || preg_match(self::LABEL, $next[0]) === 1));
    }

    private function isValue(string $line): bool
    {
        return preg_match(self::LABEL, $line) !== 1 && preg_match(self::ITEM, $line) !== 1 && preg_match(self::URL_LINE, $line) !== 1;
    }

    private function add(MailBlock $block): void
    {
        $this->flush();
        $this->blocks[] = $block;
    }

    private function flush(): void
    {
        $html = '';
        foreach ($this->text as $line) {
            $html .= ($html === '' ? '' : (preg_match(self::CONTINUATION, $line) === 1 && !str_starts_with($line, 'http') ? ' ' : '<br>')) . MailLink::inText($line);
        }
        if ($html !== '') {
            $this->blocks[] = MailBlock::text($html);
        }
        $this->text = [];
    }
}
