import type { LocationData, Reminder } from '../types';

export interface SavedPlace {
  name: string;
  address: string;
  latitude: number;
  longitude: number;
}

/** The places of earlier reminders, the most recently created first, each one once. */
export function savedPlaces(reminders: Reminder[]): SavedPlace[] {
  const places = new Map<string, SavedPlace>();
  const newestFirst = [...reminders].sort((a, b) => (b.createdAt ?? '').localeCompare(a.createdAt ?? ''));
  for (const { location } of newestFirst) {
    // Chain reminders have a name but no fixed place.
    if (location.isChain) continue;
    const list: LocationData[] = location.locations?.length ? location.locations : [location];
    list.forEach((place, i) => {
      if (!Number.isFinite(place.latitude) || !Number.isFinite(place.longitude)) return;
      // Four decimals is about 10 metres: the same place for this app.
      const key = `${place.latitude.toFixed(4)},${place.longitude.toFixed(4)}`;
      if (places.has(key)) return;
      places.set(key, {
        // The reminder's own name is the one the user typed.
        name: (i === 0 && list.length === 1 ? location.name : place.name) || location.name,
        address: place.address ?? '',
        latitude: place.latitude,
        longitude: place.longitude,
      });
    });
  }
  return [...places.values()];
}

/** A link that opens the phone's map app, or Google Maps in a browser. */
export function directionsUrl({ latitude, longitude }: Pick<LocationData, 'latitude' | 'longitude'>): string {
  return `https://www.google.com/maps/dir/?api=1&destination=${latitude},${longitude}`;
}
