import { useEffect, useState } from 'react';

export interface BreakpointState {
  isMobile: boolean;
  isTablet: boolean;
  isDesktop: boolean;
  isCoarsePointer: boolean;
}

function readBreakpoints(): BreakpointState {
  if (typeof window === 'undefined') {
    return {
      isMobile: false,
      isTablet: false,
      isDesktop: true,
      isCoarsePointer: false,
    };
  }
  const isMobile = window.matchMedia('(max-width: 767px)').matches;
  const isTablet = window.matchMedia('(min-width: 768px) and (max-width: 1023px)').matches;
  const isDesktop = window.matchMedia('(min-width: 1024px)').matches;
  const isCoarsePointer = window.matchMedia('(pointer: coarse)').matches;
  return { isMobile, isTablet, isDesktop, isCoarsePointer };
}

export function useBreakpoint(): BreakpointState {
  const [bp, setBp] = useState<BreakpointState>(readBreakpoints);

  useEffect(() => {
    const queries = [
      window.matchMedia('(max-width: 767px)'),
      window.matchMedia('(min-width: 768px) and (max-width: 1023px)'),
      window.matchMedia('(min-width: 1024px)'),
      window.matchMedia('(pointer: coarse)'),
    ];

    const onChange = () => setBp(readBreakpoints());
    queries.forEach((mq) => mq.addEventListener('change', onChange));
    return () => {
      queries.forEach((mq) => mq.removeEventListener('change', onChange));
    };
  }, []);

  return bp;
}
