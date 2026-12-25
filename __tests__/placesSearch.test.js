// The module reads its key once, so load it fresh with an invented key each time.
const load = (os = 'ios', env = { EXPO_PUBLIC_GOOGLE_PLACES_API_KEY: 'app-key' }) => {
  let service;
  jest.isolateModules(() => {
    require('react-native').Platform.OS = os;
    KEYS.forEach((name) => delete process.env[name]);
    Object.assign(process.env, env);
    service = require('../src/services/placesService');
  });
  return service;
};
const KEYS = [
  'EXPO_PUBLIC_GOOGLE_PLACES_API_KEY',
  'EXPO_PUBLIC_GOOGLE_PLACES_WEB_API_KEY',
  'EXPO_PUBLIC_ANDROID_CERT_SHA1',
];
const answer = (body, status = 200) => ({ ok: status < 400, status, json: async () => body });
const suggestion = (id, name = `Shop ${id}`) => ({
  placePrediction: {
    placeId: id,
    text: { text: `${name}, Main St` },
    structuredFormat: { mainText: { text: name } },
    types: ['pharmacy'],
  },
});
const spot = { location: { latitude: 1, longitude: 2 }, formattedAddress: '1 Main St' };
const body = (call) => JSON.parse(call[1].body);

const realFetch = global.fetch;
const savedKeys = KEYS.map((name) => [name, process.env[name]]);
beforeEach(() => {
  jest.clearAllMocks();
  global.fetch = jest.fn();
});
afterAll(() => {
  global.fetch = realFetch;
  require('react-native').Platform.OS = 'ios';
  savedKeys.forEach(([name, value]) => {
    if (value === undefined) delete process.env[name];
    else process.env[name] = value;
  });
});

describe('searching a place by name or address', () => {
  /** Answers the suggestions first and each place after that. */
  const google = (suggestions, details = () => answer(spot)) =>
    fetch.mockImplementation(async (url) => (url.endsWith(':autocomplete') ? answer({ suggestions }) : details(url)));

  it('returns name, address and position of each suggestion', async () => {
    google([suggestion('a'), suggestion('b')]);
    expect(await load().autocompleteSearch('shop')).toEqual([
      { placeId: 'a', name: 'Shop a', address: 'Shop a, Main St', latitude: 1, longitude: 2, types: ['pharmacy'] },
      { placeId: 'b', name: 'Shop b', address: 'Shop b, Main St', latitude: 1, longitude: 2, types: ['pharmacy'] },
    ]);
    // Paid requests: one for the suggestions and one for each result
    expect(fetch).toHaveBeenCalledTimes(3);
  });

  it('never makes more than 16 paid requests for one search', async () => {
    google(Array.from({ length: 30 }, (_, i) => suggestion(String(i))));
    expect(await load().autocompleteSearch('shop')).toHaveLength(15);
    expect(fetch).toHaveBeenCalledTimes(16);
  });

  it('spends nothing on an empty or one-letter search', async () => {
    const { autocompleteSearch } = load();
    expect(await autocompleteSearch('')).toEqual([]);
    expect(await autocompleteSearch('a')).toEqual([]);
    expect(fetch).not.toHaveBeenCalled();
  });

  it('prefers places near the user when it knows where that is', async () => {
    google([]);
    const { autocompleteSearch } = load();
    await autocompleteSearch('shop', { latitude: 35, longitude: -78 });
    await autocompleteSearch('shop');
    expect(body(fetch.mock.calls[0]).locationBias.circle.center).toEqual({ latitude: 35, longitude: -78 });
    expect(body(fetch.mock.calls[1]).locationBias).toBeUndefined();
  });

  it('leaves out places without a position, and makes do without names', async () => {
    google(
      [{}, suggestion('gone'), suggestion('nowhere'), suggestion('offline'), { placePrediction: { placeId: 'bare' } }],
      (url) => {
        if (url.endsWith('/gone')) return answer({ error: {} }, 404);
        if (url.endsWith('/nowhere')) return answer({});
        if (url.endsWith('/offline')) throw new Error('offline');
        return answer({ location: spot.location });
      }
    );
    expect(await load().autocompleteSearch('shop')).toEqual([
      { placeId: 'bare', name: 'Unknown', address: '', latitude: 1, longitude: 2, types: [] },
    ]);
  });

  it.each([400, 401, 403])('says the search is not working when Google refuses the key (%s)', async (status) => {
    fetch.mockResolvedValue(answer({ error: { message: 'API key expired' } }, status));
    const { autocompleteSearch, PlacesApiKeyError } = load();
    const error = await autocompleteSearch('shop').catch((e) => e);
    expect(error).toBeInstanceOf(PlacesApiKeyError);
    expect(error.message).toBe('API key expired');
  });

  it('explains a refusal that has no message', async () => {
    fetch.mockResolvedValue(answer({}, 403));
    await expect(load().autocompleteSearch('shop')).rejects.toThrow('Places API request was rejected.');
  });

  it('finds nothing, without an error, when Google is down or the phone offline', async () => {
    const { autocompleteSearch } = load();
    fetch.mockResolvedValueOnce(answer({}, 503));
    expect(await autocompleteSearch('shop')).toEqual([]);
    fetch.mockRejectedValueOnce(new Error('offline'));
    expect(await autocompleteSearch('shop')).toEqual([]);
  });

  it('gives up on a request that hangs for ten seconds', async () => {
    jest.useFakeTimers();
    try {
      fetch.mockImplementation(
        (_url, { signal }) =>
          new Promise((_resolve, reject) => signal.addEventListener('abort', () => reject(new Error('aborted'))))
      );
      let result;
      load().autocompleteSearch('shop').then((r) => { result = r; });
      await jest.advanceTimersByTimeAsync(9900);
      expect(result).toBeUndefined();
      await jest.advanceTimersByTimeAsync(200);
      expect(result).toEqual([]);
    } finally {
      jest.useRealTimers();
    }
  });

  it('keeps a place id from changing which address is asked', async () => {
    fetch.mockResolvedValue(answer(spot));
    await load().getPlaceDetailsNew('../x?key=1#y');
    expect(fetch.mock.calls[0][0]).toBe('https://places.googleapis.com/v1/places/..%2Fx%3Fkey%3D1%23y');
  });
});

describe('what is sent along to prove which app is asking', () => {
  const headers = async (os, env) => {
    fetch.mockResolvedValue(answer({}));
    await load(os, env).autocompleteSearch('shop');
    return fetch.mock.calls[0][1].headers;
  };
  const key = { EXPO_PUBLIC_GOOGLE_PLACES_API_KEY: 'app-key' };

  it('is the bundle id on an iPhone', async () => {
    expect(await headers('ios', key)).toMatchObject({
      'X-Goog-Api-Key': 'app-key',
      'X-Ios-Bundle-Identifier': 'com.forgetmenot.app',
    });
  });

  it('is the package, and the certificate when it is known, on Android', async () => {
    const without = await headers('android', key);
    expect(without['X-Android-Package']).toBe('com.forgetmenot.app');
    expect(without).not.toHaveProperty('X-Android-Cert');
    fetch.mockClear();
    expect(await headers('android', { ...key, EXPO_PUBLIC_ANDROID_CERT_SHA1: 'AB12' })).toHaveProperty('X-Android-Cert', 'AB12');
  });
});

describe('searching a chain', () => {
  it('lists every known chain before anything is typed, at no cost', async () => {
    const { searchBusinessChains, getPopularChainNames } = load();
    expect((await searchBusinessChains('')).map((c) => c.name)).toEqual(getPopularChainNames());
    expect(fetch).not.toHaveBeenCalled();
  });

  it('adds what Google knows to the known chains, each name once', async () => {
    fetch.mockResolvedValue(
      answer({
        suggestions: [
          suggestion('1', 'cvs pharmacy'),
          suggestion('2', 'CVS Photo'),
          suggestion('3', 'CVS Photo'),
          {},
          { placePrediction: { text: { text: 'CVS Depot' } } },
          { placePrediction: {} },
        ],
      })
    );
    const found = await load().searchBusinessChains('cvs');
    expect(found.map((c) => [c.name, c.source, c.category])).toEqual([
      ['CVS Pharmacy', 'popular', 'Pharmacy'],
      ['CVS Photo', 'api', 'pharmacy'],
      ['CVS Depot', 'api', 'Business'],
      ['Unknown', 'api', 'Business'],
    ]);
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['refuses', () => fetch.mockResolvedValue(answer({}, 403))],
    ['has nothing', () => fetch.mockResolvedValue(answer({}))],
    ['cannot be reached', () => fetch.mockRejectedValue(new Error('offline'))],
  ])('still offers the known chains when Google %s', async (_name, arrange) => {
    arrange();
    expect((await load().searchBusinessChains('cvs')).map((c) => c.name)).toEqual(['CVS Pharmacy']);
  });
});

describe('branches near the phone', () => {
  const near = (service) => service.checkChainProximity(1, 2, 'CVS');

  it('finds none, and asks nobody, without a key', async () => {
    expect(await near(load('ios', {}))).toBeNull();
    expect(await near(load('ios', { EXPO_PUBLIC_GOOGLE_PLACES_API_KEY: 'YOUR_API_KEY_HERE' }))).toBeNull();
    expect(fetch).not.toHaveBeenCalled();
  });

  it('skips a branch without a position and still finds the next', async () => {
    fetch.mockResolvedValue(answer({ places: [{ id: 'x' }, { id: 'y', location: { latitude: 1, longitude: 2 } }] }));
    expect(await near(load())).toMatchObject({ placeId: 'y', name: 'CVS', distance: 0 });
  });

  it('finds none when Google refuses or knows no branch', async () => {
    fetch.mockResolvedValueOnce(answer({}, 500)).mockResolvedValueOnce(answer({}));
    const service = load();
    expect(await near(service)).toBeNull();
    expect(await near(service)).toBeNull();
    // The refusal was not remembered; "no branch here" is, for a day.
    expect(await near(service)).toBeNull();
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it('never searches wider than Google accepts', async () => {
    fetch.mockResolvedValue(answer({}));
    const { findNearbyChainLocations } = load();
    await findNearbyChainLocations(1, 2, 'CVS', 90000);
    await findNearbyChainLocations(1, 2, 'CVS', -5);
    expect(fetch.mock.calls.map((c) => body(c).locationBias.circle.radius)).toEqual([50000, 0]);
  });

  it('counts a name that cannot be read as no branch', async () => {
    expect(await load().checkChainProximity(1, 2, undefined)).toBeNull();
  });
});
