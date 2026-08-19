'use client';

import dynamic from 'next/dynamic';

// Lazy-load the (Radix-backed) getting-started dialog so it is not part of the
// homepage's initial interactive JS payload. `ssr: false` keeps the modal out
// of the SSR HTML, matching the repo's existing lazy-mount pattern.
const GettingStartedModal = dynamic(
    () => import('@/components/GettingStartedModal'),
    { ssr: false }
);

export default function GettingStartedModalMount() {
    return <GettingStartedModal />;
}