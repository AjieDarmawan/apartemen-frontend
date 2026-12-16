export type Position = { latitude: number; longitude: number; accuracy: number };

/** Lokasi HP saat ini (maks. 8 detik). Ditolak/tidak tersedia = undefined. */
export function currentPosition(): Promise<Position | undefined> {
  if (!navigator.geolocation) return Promise.resolve(undefined);
  return new Promise((resolve) => navigator.geolocation.getCurrentPosition(
    ({ coords }) => resolve({ latitude: coords.latitude, longitude: coords.longitude, accuracy: coords.accuracy }),
    () => resolve(undefined),
    { enableHighAccuracy: true, timeout: 8000, maximumAge: 30_000 },
  ));
}
