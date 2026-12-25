<?php

declare(strict_types=1);

namespace App\Deployment\ContentUpgrade\Texts;

use App\Core\Content\PageText;

final readonly class PostText implements TextPlace
{
    public function __construct(
        private KnownPost $post,
        private PostField $field,
    ) {
    }

    public function label(): string
    {
        return $this->post->name() . ' ' . $this->field->value;
    }

    public function read(): ?string
    {
        $post = $this->post->find();

        return $post === null ? null : $this->field->of($post);
    }

    public function write(string $text): void
    {
        PageText::save($this->post->get(), $this->field->with($text));
        if ($this->read() !== $text) {
            throw new \RuntimeException(sprintf('"%s" was not saved.', $this->label()));
        }
    }
}
