<?php

declare(strict_types=1);

namespace App\Forms\Definition;

use App\Core\Config\OptionsRepository;
use App\Pages\PageBlock;
use App\Pages\PageBlocks;
use App\ThirdParty\ACF\Blocks\BlockForm;

final readonly class CateringTimes
{
    public const string FIRST = 'first_time';

    public const string LAST = 'last_time';

    public const string USUAL_FIRST = '12:00';

    public const string USUAL_LAST = '21:00';

    private const int STEP_MINUTES = 15;

    /**
     * @return array<string, string>
     */
    public static function onForm(): array
    {
        $form = self::form();
        $times = self::between($form?->text(self::FIRST) ?? '', $form?->text(self::LAST) ?? '');

        return $times !== [] ? $times : self::between(self::USUAL_FIRST, self::USUAL_LAST);
    }

    /**
     * @return array<string, string>
     */
    public static function ofDay(): array
    {
        $times = array_map(
            static fn (int $minutes): string => sprintf('%02d:%02d', intdiv($minutes, 60), $minutes % 60),
            range(0, 24 * 60 - self::STEP_MINUTES, self::STEP_MINUTES),
        );

        return array_combine($times, $times);
    }

    /**
     * @return array<string, string>
     */
    private static function between(string $first, string $last): array
    {
        $day = self::ofDay();

        return isset($day[$first], $day[$last])
            ? array_filter($day, static fn (string $time): bool => $time >= $first && $time <= $last)
            : [];
    }

    private static function form(): ?PageBlock
    {
        $pageId = OptionsRepository::instance()->restaurant()->cateringPageId();
        $page = $pageId > 0 ? get_post($pageId) : null;

        return $page instanceof \WP_Post ? PageBlocks::of($page)->first(BlockForm::$blockName) : null;
    }
}
