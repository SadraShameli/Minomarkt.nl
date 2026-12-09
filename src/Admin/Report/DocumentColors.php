<?php

declare(strict_types=1);

namespace App\Admin\Report;

final readonly class DocumentColors
{
    private function __construct(
        public int $paper,
        public int $ink,
        public int $muted,
        public int $rule,
        public int $accent,
    ) {
    }

    public static function load(string $paletteFile): self
    {
        $json = is_readable($paletteFile) ? file_get_contents($paletteFile) : false;
        $palette = is_string($json) ? json_decode($json, true) : null;
        if (!is_array($palette)) {
            throw new DocumentRenderFailed('The built theme color palette is unavailable.');
        }

        return new self(
            paper: self::color($palette['white'] ?? null, 'white'),
            ink: self::color($palette['black'] ?? null, 'black'),
            muted: self::color($palette['dark-450'] ?? null, 'dark-450'),
            rule: self::color($palette['dark-50'] ?? null, 'dark-50'),
            accent: self::color($palette['primary-700'] ?? null, 'primary-700'),
        );
    }

    private static function color(mixed $channels, string $name): int
    {
        $red = is_array($channels) ? $channels[0] ?? null : null;
        $green = is_array($channels) ? $channels[1] ?? null : null;
        $blue = is_array($channels) ? $channels[2] ?? null : null;
        if (!is_int($red) || $red < 0 || $red > 255
            || !is_int($green) || $green < 0 || $green > 255
            || !is_int($blue) || $blue < 0 || $blue > 255
        ) {
            throw new DocumentRenderFailed(sprintf('The theme color %s is invalid.', $name));
        }

        return ($red << 16) | ($green << 8) | $blue;
    }
}
