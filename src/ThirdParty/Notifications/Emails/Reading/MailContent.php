<?php

declare(strict_types=1);

namespace App\ThirdParty\Notifications\Emails\Reading;

final readonly class MailContent
{
    /**
     * @param list<MailBlock> $blocks
     */
    private function __construct(public array $blocks, public string $heading)
    {
    }

    /**
     * @param list<MailBlock> $blocks
     */
    public static function of(array $blocks, string $heading = ''): self
    {
        return new self(self::withButton(self::joined($blocks)), $heading);
    }

    public function plain(): string
    {
        return trim(implode(' ', array_filter(array_map(static fn (MailBlock $block): string => $block->plain(), $this->blocks))));
    }

    /**
     * @param list<MailBlock> $blocks
     * @return list<MailBlock>
     */
    private static function joined(array $blocks): array
    {
        $joined = [];
        foreach ($blocks as $block) {
            $previous = array_pop($joined);
            if ($previous !== null && !$previous->joins($block)) {
                $joined[] = $previous;
                $previous = null;
            }
            $joined[] = $previous?->with($block) ?? $block;
        }

        return $joined;
    }

    /**
     * @param list<MailBlock> $blocks
     * @return list<MailBlock>
     */
    private static function withButton(array $blocks): array
    {
        $links = array_filter($blocks, static fn (MailBlock $block): bool => $block->isLabelledLink());
        $hasButton = array_filter($blocks, static fn (MailBlock $block): bool => $block->part === MailPart::Button) !== [];
        if ($hasButton || count($links) !== 1) {
            return $blocks;
        }

        $index = array_key_first($links);

        return array_values(array_replace($blocks, [$index => $links[$index]->asButton()]));
    }
}
