// The module reads its key once, so load it fresh with a fake key each time.
const load = (os = 'ios', env = {}) => {
  let service;
  jest.isolateModules(() => {
    require('react-native').Platform.OS = os;
    Object.assign(process.env, env);
    service = require('../src/services/placesService');
  });
  return service;
};

const START = { latitude: 37.7749, longitude: -122.4194 };
/** Moves north by a number of metres. */
const north = (metres) => START.latitude + metres / 111195;
const place = (id, metres) => ({
  id,
  displayName: { text: 'CVS Pharmacy' },
  formattedAddress: `${id} Main St`,
  location: { latitude: north(metres), longitude: START.longitude },
});
const reply = (places) =>
  Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve({ places }) });

describe('chain reminder lookups', () => {
  const realFetch = global.fetch;
  let service;
  const check = (metres) =>
    service.checkChainProximity(north(metres), START.longitude, 'CVS Pharmacy', 5000, 100);

  beforeEach(() => {
    global.fetch = jest.fn(() => reply([place('A', 2000)]));
    service = load('ios', { EXPO_PUBLIC_GOOGLE_PLACES_API_KEY: 'app-key' });
  });
  afterEach(() => {
    jest.restoreAllMocks();
    global.fetch = realFetch;
    delete process.env.EXPO_PUBLIC_GOOGLE_PLACES_API_KEY;
    delete process.env.EXPO_PUBLIC_GOOGLE_PLACES_WEB_API_KEY;
  });

  it('asks the paid API once while the phone moves around the same area', async () => {
    for (let metres = 0; metres < 1800; metres += 50) {
      expect(await check(metres)).toBeNull();
    }
    expect(await check(1950)).toMatchObject({ address: 'A Main St' });
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it('asks again after leaving the searched area', async () => {
    await check(0);
    await check(4800);
    expect(fetch).toHaveBeenCalledTimes(1);
    await check(4950);
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it('asks again sooner where there are more shops than one reply holds', async () => {
    fetch.mockImplementation(() =>
      reply(Array.from({ length: 20 }, (_, i) => place(`S${i}`, 3000 + i)))
    );
    await check(0);
    await check(800);
    expect(fetch).toHaveBeenCalledTimes(1);
    await check(1000);
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it('asks again after a day', async () => {
    const now = Date.now();
    const clock = jest.spyOn(Date, 'now').mockReturnValue(now);
    await check(0);
    clock.mockReturnValue(now + 25 * 60 * 60 * 1000);
    await check(0);
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it('uses the last known shops when the API cannot be reached', async () => {
    await check(0);
    fetch.mockImplementation(() => Promise.reject(new Error('offline')));
    const now = Date.now();
    jest.spyOn(Date, 'now').mockReturnValue(now + 25 * 60 * 60 * 1000);
    expect(await check(2000)).toMatchObject({ address: 'A Main St' });
  });
});

describe('key for the website', () => {
  const realFetch = global.fetch;
  beforeEach(() => {
    global.fetch = jest.fn(() => reply([]));
  });
  afterEach(() => {
    global.fetch = realFetch;
    require('react-native').Platform.OS = 'ios';
    delete process.env.EXPO_PUBLIC_GOOGLE_PLACES_API_KEY;
    delete process.env.EXPO_PUBLIC_GOOGLE_PLACES_WEB_API_KEY;
  });

  it('never sends the app key from a browser', async () => {
    const service = load('web', { EXPO_PUBLIC_GOOGLE_PLACES_API_KEY: 'app-key' });
    await expect(service.autocompleteSearch('pharmacy')).rejects.toThrow('No Places API key');
    await service.searchBusinessChains('pharmacy');
    expect(fetch).not.toHaveBeenCalled();
  });

  it('sends the web key when there is one', async () => {
    const service = load('web', {
      EXPO_PUBLIC_GOOGLE_PLACES_API_KEY: 'app-key',
      EXPO_PUBLIC_GOOGLE_PLACES_WEB_API_KEY: 'web-key',
    });
    await service.autocompleteSearch('pharmacy');
    expect(fetch.mock.calls[0][1].headers['X-Goog-Api-Key']).toBe('web-key');
  });
});
