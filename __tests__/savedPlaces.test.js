import { directionsUrl, savedPlaces } from '../src/utils/savedPlaces';

const reminder = (createdAt, location) => ({ id: createdAt, text: 'x', createdAt, completed: false, location });

describe('savedPlaces', () => {
  it('lists each place once, the newest first, under the name the user gave it', () => {
    const shop = { address: '1 Main St', latitude: 35.1, longitude: -78.1 };
    const places = savedPlaces([
      reminder('2026-01-01', { name: 'Shop', ...shop, locations: [{ name: 'Shop', ...shop }] }),
      reminder('2026-03-01', { name: 'My grocery store', ...shop, locations: [{ name: 'Food Lion', ...shop }] }),
      reminder('2026-02-01', { name: 'Gym', latitude: 35.2, longitude: -78.2 }),
    ]);
    expect(places).toEqual([
      { name: 'My grocery store', ...shop },
      { name: 'Gym', address: '', latitude: 35.2, longitude: -78.2 },
    ]);
  });

  it('splits a reminder with several places and skips chains', () => {
    const places = savedPlaces([
      reminder('2026-01-02', { name: 'CVS', isChain: true }),
      reminder('2026-01-01', {
        name: 'Either one',
        latitude: 1,
        longitude: 2,
        locations: [
          { name: 'A', latitude: 1, longitude: 2 },
          { name: 'B', latitude: 3, longitude: 4 },
        ],
      }),
    ]);
    expect(places.map((p) => p.name)).toEqual(['A', 'B']);
  });

  it('links to directions by coordinates', () => {
    expect(directionsUrl({ latitude: 35.5, longitude: -78.25 })).toBe(
      'https://www.google.com/maps/dir/?api=1&destination=35.5,-78.25'
    );
  });
});
