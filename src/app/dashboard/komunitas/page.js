'use client';

import { Tabs } from '@/components/Tabs';
import PengumumanPage from '../pengumuman/page';
import GaleriPage from '../galeri/page';
import KomentarPage from '../komentar/page';
import CarouselPage from '../carousel/page';

export default function KomunitasSection() {
  return (
    <Tabs tabs={[
      { key: 'pengumuman', label: 'Pengumuman', render: () => <PengumumanPage /> },
      { key: 'galeri', label: 'Galeri', render: () => <GaleriPage /> },
      { key: 'komentar', label: 'Komentar', render: () => <KomentarPage /> },
      { key: 'carousel', label: 'Carousel', render: () => <CarouselPage /> },
    ]} />
  );
}
