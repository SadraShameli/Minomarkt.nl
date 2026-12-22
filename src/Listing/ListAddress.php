<?php

declare(strict_types=1);

namespace App\Listing;

final readonly class ListAddress implements PageAddress
{
    /**
     * @param array<string, string> $parameters
     */
    public function __construct(
        public string $url,
        public string $pageParameter,
        public array $parameters = [],
    ) {
    }

    public function with(string $parameter, string $value): self
    {
        return new self($this->url, $this->pageParameter, [...$this->parameters, $parameter => $value]);
    }

    public function forPage(int $page): string
    {
        $parameters = array_filter($this->parameters, static fn (string $value): bool => $value !== '');
        if ($page > 1) {
            $parameters[$this->pageParameter] = (string) $page;
        }

        return add_query_arg(array_map(rawurlencode(...), $parameters), $this->url);
    }
}
