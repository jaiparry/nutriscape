import React, { ReactNode } from 'react';

/** Native apps get correct safe areas from the system. */
export function SafeAreaFix({ children }: { children: ReactNode }) {
  return <>{children}</>;
}
