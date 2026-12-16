'use client';

import { useState } from 'react';
import { useResource } from '@/components/Workspace';
import { useAuth } from '@/lib/auth';

type Property = { id: string; name: string };

/** Properti yang dipilih: bawaan properti pertama. */
export function usePropertyPicker() {
  const { can } = useAuth();
  const properties = useResource<Property[]>('/properties', can('unit.view'));
  const [picked, setPicked] = useState('');
  const propertyId = picked || properties.data?.[0]?.id || '';
  const select = <label>Properti<select value={propertyId} onChange={(event) => setPicked(event.target.value)}>
    {properties.data?.map((row) => <option key={row.id} value={row.id}>{row.name}</option>)}
  </select></label>;
  return { propertyId, properties, select };
}

