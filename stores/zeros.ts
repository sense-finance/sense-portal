import create from 'zustand';
import invariant from 'tiny-invariant';

import Zero from '../types/zero';

type Store = {
  availableZeros: Zero[];
  selectedZero: Zero | null;
  scrollPosition: number;
  setScrollPosition: (scrollY: number) => void;
  setSelectedZero: (zero: Zero) => void;
  clearSelectedZero: () => void;
};

const useZerosStore = create<Store>((set) => ({
  availableZeros: [
    {
      asset: 'aDai',
      expiration: new Date('February 19 2021'),
      apy: 1.26,
      twoPctDepth: 77832,
      slug: 'adai-february-19-2021',
    },
    {
      asset: 'cDai',
      expiration: new Date('February 19 2021'),
      apy: 3.1,
      twoPctDepth: 88293,
      slug: 'cdai-february-19-2021',
    },
    {
      asset: 'aDai',
      expiration: new Date('April 19 2021'),
      apy: 1.8,
      twoPctDepth: 100023,
      slug: 'adai-april-19-2021',
    },
    {
      asset: 'cDai',
      expiration: new Date('April 19 2021'),
      apy: 6.41,
      twoPctDepth: 99341,
      slug: 'cdai-april-19-2021',
    },
    {
      asset: 'aDai',
      expiration: new Date('September 17 2021'),
      apy: 2.63,
      twoPctDepth: 662233,
      slug: 'adai-september-17-2021',
    },
    {
      asset: 'cDai',
      expiration: new Date('September 17 2021'),
      apy: 8.77,
      twoPctDepth: 121431,
      slug: 'cdai-september-17-2021',
    },
    {
      asset: 'aDai',
      expiration: new Date('December 17 2021'),
      apy: 3.3,
      twoPctDepth: 55,
      slug: 'adai-december-17-2021',
    },
    {
      asset: 'cDai',
      expiration: new Date('December 17 2021'),
      apy: 10.55,
      twoPctDepth: 6623,
      slug: 'cdai-december-17-2021',
    },
  ],

  selectedZero: null,
  scrollPosition: 0,

  setSelectedZero: (zero: Zero) => {
    set({ selectedZero: zero });
  },

  clearSelectedZero: () => {
    set({ selectedZero: null });
  },

  setScrollPosition: (scrollY: number) => {
    set({ scrollPosition: scrollY });
  },
}));

const zerosSelectors = {
  getZero: (state, zeroSlug) => {
    const zero = state.availableZeros.find((zero) => zero.slug === zeroSlug);
    invariant(zero, `Unable to find zero with slug ${zeroSlug}`);
    return zero;
  },
};

export { zerosSelectors };
export default useZerosStore;
