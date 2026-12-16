import { useQuery } from '@tanstack/react-query';
import { get } from '../../lib/api';
import type { UnitRow, UnitsMeta } from './types';

export function useUnits() {
  return useQuery({
    queryKey: ['units'],
    queryFn: async () => {
      const r = await get<UnitRow[]>('/units');
      return { units: r.data, meta: r.meta as unknown as UnitsMeta };
    },
    refetchInterval: 60_000,
  });
}
