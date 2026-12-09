function initMenuBookScrollSpy(): void {
    const blocks = document.querySelectorAll<HTMLElement>('.mino-menu-book');

    blocks.forEach((block) => {
        const navLinks = Array.from(
            block.querySelectorAll<HTMLAnchorElement>(
                '.mino-menu-book__nav-link',
            ),
        );
        const sections = Array.from(
            block.querySelectorAll<HTMLElement>('.mino-menu-book__section[id]'),
        );

        if (!navLinks.length || !sections.length) return;

        function updateActive(): void {
            const midpoint = window.innerHeight / 2;
            let activeId: string | null = null;

            for (const section of sections) {
                if (section.getBoundingClientRect().top <= midpoint) {
                    activeId = section.id;
                }
            }

            for (const link of navLinks) {
                const href = link.getAttribute('href');
                const id = href ? href.slice(1) : '';
                link.classList.toggle('is-active', id === activeId);
            }
        }

        window.addEventListener('scroll', updateActive, { passive: true });
        updateActive();
    });
}

document.addEventListener('DOMContentLoaded', initMenuBookScrollSpy);
