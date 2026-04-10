'use client';

import { ReactNode } from 'react';
import { Toaster } from '@/components/ui/toaster';

// Theme provider would go here if using next-themes

interface ProvidersProps {
  children: ReactNode;
}

export function Providers({ children }: ProvidersProps) {
  return (
    <>
      {children}
      <Toaster />
    </>
  );
}

