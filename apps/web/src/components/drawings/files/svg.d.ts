declare module '~/components/drawings/files/*.svg' {
    import type { StaticImageData } from 'next/image';

    const drawing: StaticImageData;
    export default drawing;
}
