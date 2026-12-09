<?php

declare(strict_types=1);

namespace App\Admin\Screen;

final readonly class OrderCardContext
{
    private const SEPARATOR = '.';

    public function __construct(public int $orderId, public ?ButtonTarget $back = null)
    {
    }

    public static function fromArgument(string $argument): self
    {
        [$id, $code, $page, $previous] = array_pad(explode(self::SEPARATOR, trim($argument), 4), 4, '');
        $id = ltrim($id, '#');
        $route = ScreenRoute::fromCode($code);
        $back = in_array($route, [ScreenRoute::Today, ScreenRoute::Open, ScreenRoute::Search], true) && ctype_digit($page)
            ? ButtonTarget::navigate($route, $previous, (int) $page)
            : null;

        return new self(ctype_digit($id) ? (int) $id : 0, $back);
    }

    public function argument(): string
    {
        return $this->back?->route !== null
            ? implode(self::SEPARATOR, [$this->orderId, $this->back->route->code(), $this->back->page, $this->back->argument])
            : (string) $this->orderId;
    }
}
