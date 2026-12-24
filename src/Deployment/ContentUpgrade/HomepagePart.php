<?php

declare(strict_types=1);

namespace App\Deployment\ContentUpgrade;

enum HomepagePart: string
{
    case Shop = 'home-shop';
    case Catering = 'home-catering';

    public const string TEXT = 'description';

    public const string PHOTO = 'image';

    private const string REPLACED_TEXTS = 'mino_replaced_home_texts';

    private const string FILLED_PHOTOS = 'mino_page_photos';

    public function label(): string
    {
        return match ($this) {
            self::Shop => __('Onze winkel', 'minomarkt'),
            self::Catering => __('Catering', 'minomarkt'),
        };
    }

    public function hasOldText(BlockDraft $block): bool
    {
        $replaced = $this->replacedText();

        return $replaced === null || $replaced === self::fingerprint($block);
    }

    public function replaceText(BlockDraft $block, string $text): void
    {
        $replaced = get_option(self::REPLACED_TEXTS, []);
        update_option(self::REPLACED_TEXTS, [...(is_array($replaced) ? $replaced : []), $this->value => self::fingerprint($block)], false);
        $block->set(self::TEXT, '<p>' . $text . '</p>');
    }

    public function replacePhoto(BlockDraft $block): void
    {
        $filled = get_option(self::FILLED_PHOTOS, []);
        $photo = is_array($filled) ? $filled[$this->value] ?? null : null;
        if (!is_array($photo)) {
            $block->set(self::PHOTO, $this->replacedText() === null ? '' : $block->text(self::PHOTO));
        } elseif ($block->text(self::PHOTO) === (string) $photo['replaced']) {
            $block->set(self::PHOTO, (string) $photo['photo']);
        }
    }

    private function replacedText(): ?string
    {
        $replaced = get_option(self::REPLACED_TEXTS, []);
        $text = is_array($replaced) ? $replaced[$this->value] ?? null : null;

        return is_string($text) ? $text : null;
    }

    private static function fingerprint(BlockDraft $block): string
    {
        return hash('xxh128', $block->text(self::TEXT));
    }
}
