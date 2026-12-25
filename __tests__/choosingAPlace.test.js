import React from 'react';
import { Alert } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import * as Location from 'expo-location';
import { render, fireEvent, act } from '../src/test-utils';
import LocationPicker from '../src/components/LocationPicker';
import * as placesService from '../src/services/placesService';
import { ThemeProvider } from '../src/utils/ThemeContext';
import { useSubscription } from '../src/utils/SubscriptionContext';

const mockNavigate = jest.fn();
jest.mock('@react-navigation/native', () => ({ useNavigation: () => ({ navigate: mockNavigate }) }));
jest.mock('../src/utils/SubscriptionContext', () => ({ useSubscription: jest.fn() }));

const metrics = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } };
const place = (name, latitude, longitude = 2) => ({ name, address: `${name} St`, latitude, longitude, types: [] });
const SEARCH = 'Search for a place or address';
const HERE = { latitude: 35.8, longitude: -78.8 };

let props;
let screen;
const element = (visible) => (
  <ThemeProvider>
    <SafeAreaProvider initialMetrics={metrics}>
      <LocationPicker visible={visible} {...props} />
    </SafeAreaProvider>
  </ThemeProvider>
);
const open = (extra) => {
  props = { onClose: jest.fn(), onLocationSelect: jest.fn(), ...extra };
  screen = render(element(true));
};
const premium = (isPremium) => useSubscription.mockReturnValue({ isPremium });
const search = async (text, label = SEARCH) => {
  fireEvent.changeText(screen.getByLabelText(label), text);
  await act(async () => jest.advanceTimersByTime(300));
};
const press = (text) => fireEvent.press(screen.getByText(text));
// No return value: act would wait for a handler that a test holds back.
const pressAndWait = async (text) => { await act(async () => { press(text); }); };
const chosen = () => props.onLocationSelect.mock.calls[0][0];

beforeEach(() => {
  jest.useFakeTimers();
  jest.clearAllMocks();
  premium(false);
  jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  jest.spyOn(placesService, 'autocompleteSearch').mockResolvedValue([]);
  Location.requestForegroundPermissionsAsync = jest.fn(async () => ({ status: 'granted' }));
  Location.getCurrentPositionAsync = jest.fn(async () => ({ coords: HERE }));
  Location.reverseGeocodeAsync = jest.fn(async () => [{ name: 'Home', street: '1 Main St', city: 'Cary', region: null }]);
});
afterEach(() => {
  screen.unmount();
  jest.useRealTimers();
  jest.restoreAllMocks();
});

describe('searching', () => {
  it('waits until typing stops and asks once, from three letters on', async () => {
    open();
    await search('ba');
    fireEvent.changeText(screen.getByLabelText(SEARCH), 'ban');
    await search('bank');
    expect(placesService.autocompleteSearch.mock.calls).toEqual([['bank', null]]);
  });

  it('saves the result that was chosen', async () => {
    placesService.autocompleteSearch.mockResolvedValue([place('Bank', 1), place('Bakery', 3)]);
    open({ reminderText: 'Deposit cheque' });
    expect(screen.getByText('Deposit cheque')).toBeTruthy();
    await search('ba nk');
    press('Bakery');
    press('Save');
    expect(chosen()).toMatchObject({
      name: 'Bakery', address: 'Bakery St', latitude: 3, longitude: 2, radius: 100, isChain: false,
      locations: [{ name: 'Bakery', latitude: 3 }],
    });
    expect(props.onClose).toHaveBeenCalledTimes(1);
  });

  it('says when nothing was found', async () => {
    placesService.autocompleteSearch.mockResolvedValue(null);
    open();
    await search('zzz');
    expect(screen.getByText(/Nothing found/)).toBeTruthy();
  });

  it('tells a search that does not work from one without results', async () => {
    placesService.autocompleteSearch.mockRejectedValueOnce(new placesService.PlacesApiKeyError('expired'));
    open();
    await search('bank');
    expect(screen.getByText(/isn’t working right now/)).toBeTruthy();
    placesService.autocompleteSearch.mockRejectedValueOnce(new Error('odd'));
    await search('bakery');
    expect(screen.getByText(/Nothing found/)).toBeTruthy();
  });

  it('forgets everything when it is closed', async () => {
    placesService.autocompleteSearch.mockResolvedValue([place('Bank', 1)]);
    open();
    await search('bank');
    press('Bank');
    fireEvent.press(screen.getByLabelText('Close'));
    expect(props.onClose).toHaveBeenCalled();
    screen.rerender(element(false));
    screen.rerender(element(true));
    expect(screen.queryByText('Bank')).toBeNull();
    press('Save');
    expect(props.onLocationSelect).not.toHaveBeenCalled();
  });

  it('asks nothing more after it has gone', async () => {
    open();
    fireEvent.changeText(screen.getByLabelText(SEARCH), 'bank');
    screen.unmount();
    act(() => jest.advanceTimersByTime(1000));
    expect(placesService.autocompleteSearch).not.toHaveBeenCalled();
  });
});

describe('using where I am now', () => {
  it('names the place after its address', async () => {
    open();
    await pressAndWait('Use where I am now');
    press('Save');
    expect(chosen()).toMatchObject({ name: 'Home', address: 'Home, 1 Main St, Cary', ...HERE });
  });

  it('explains why it needs permission when that is refused', async () => {
    Location.requestForegroundPermissionsAsync.mockResolvedValue({ status: 'denied' });
    open();
    await pressAndWait('Use where I am now');
    expect(Alert.alert.mock.calls[0][0]).toBe('Permission Required');
    expect(Location.getCurrentPositionAsync).not.toHaveBeenCalled();
    expect(screen.getByText('Use where I am now')).toBeTruthy();
  });

  it('says so when the phone cannot find itself', async () => {
    Location.getCurrentPositionAsync.mockRejectedValue(new Error('no signal'));
    open();
    await pressAndWait('Use where I am now');
    expect(Alert.alert).toHaveBeenCalledWith('Error', 'Could not get your current location');
    expect(screen.getByText('Use where I am now')).toBeTruthy();
  });

  /** Holds one step back until the test lets it finish. */
  const hold = (name) => {
    const gate = {};
    Location[name] = jest.fn(() => new Promise((resolve, reject) => Object.assign(gate, { resolve, reject })));
    return gate;
  };
  it.each([
    ['requestForegroundPermissionsAsync', { status: 'granted' }],
    ['getCurrentPositionAsync', { coords: HERE }],
    ['reverseGeocodeAsync', []],
  ])('adds nothing when cancelled during %s', async (step, result) => {
    const gate = hold(step);
    open();
    await pressAndWait('Use where I am now');
    press('Finding you… Cancel');
    await act(async () => gate.resolve(result));
    expect(screen.getByText('Use where I am now')).toBeTruthy();
    expect(screen.queryByLabelText('Name for this place')).toBeNull();
  });

  it('can be tried again when it fails after being cancelled', async () => {
    const gate = hold('getCurrentPositionAsync');
    open();
    await pressAndWait('Use where I am now');
    press('Finding you… Cancel');
    await act(async () => gate.reject(new Error('no signal')));
    expect(Alert.alert).not.toHaveBeenCalled();
    expect(screen.getByText('Use where I am now')).toBeTruthy();
  });

  it.each(['requestForegroundPermissionsAsync', 'getCurrentPositionAsync', 'reverseGeocodeAsync'])(
    'is quiet when the screen is gone before %s ends',
    async (step) => {
      const gate = hold(step);
      open();
      await pressAndWait('Use where I am now');
      screen.unmount();
      await act(async () => gate.reject(new Error('late')));
      expect(Alert.alert).not.toHaveBeenCalled();
    }
  );
});

describe('without Premium', () => {
  const saved = [place('Gym', 1), place('Office', 3)];

  it.each(['search', 'position'])('one place is the limit, also by %s', async (way) => {
    placesService.autocompleteSearch.mockResolvedValue([place('Bank', 5)]);
    open({ savedPlaces: saved });
    press('Gym');
    if (way === 'search') {
      await search('bank');
      press('Bank');
    } else {
      await pressAndWait('Use where I am now');
    }
    const [title, , buttons] = Alert.alert.mock.calls[0];
    expect(title).toBe('One place per reminder');
    expect(Location.getCurrentPositionAsync).not.toHaveBeenCalled();
    act(() => buttons[1].onPress());
    act(() => jest.advanceTimersByTime(300));
    expect(props.onClose).toHaveBeenCalled();
    expect(mockNavigate).toHaveBeenCalledWith('Paywall');
  });

  it('chain mode leads to the paywall', () => {
    open();
    fireEvent.press(screen.getByLabelText('Chain mode, needs Premium'));
    act(() => jest.advanceTimersByTime(300));
    expect(mockNavigate).toHaveBeenCalledWith('Paywall');
    expect(props.onLocationSelect).not.toHaveBeenCalled();
  });

  it('is assumed when there is no subscription to ask', () => {
    useSubscription.mockImplementation(() => { throw new Error('no provider'); });
    open();
    expect(screen.getByLabelText('Chain mode, needs Premium')).toBeTruthy();
  });
});

describe('with Premium', () => {
  beforeEach(() => premium(true));
  const saved = [place('Gym', 1), place('Office', 3)];

  it('saves several places, each one once', async () => {
    placesService.autocompleteSearch.mockResolvedValue([place('Gym again', 1)]);
    open({ savedPlaces: saved });
    press('Gym');
    press('Office');
    await search('gym');
    press('Gym again');
    await pressAndWait('Use where I am now');
    await pressAndWait('Use where I am now');
    press('Save 3 places');
    expect(chosen().locations.map((l) => l.name)).toEqual(['Gym', 'Office', 'Home']);
    expect(chosen()).toMatchObject({ name: 'Gym', latitude: 1 });
  });

  it('offers five earlier places at most, narrowed by what is typed', async () => {
    open({ savedPlaces: Array.from({ length: 7 }, (_, i) => place(`Spot ${i}`, i)) });
    expect(screen.getAllByText(/^Spot \d$/)).toHaveLength(5);
    await search('T 6 st');
    expect(screen.getAllByText(/^Spot \d$/).map((n) => n.props.children)).toEqual(['Spot 6']);
  });

  const chainMode = () => fireEvent.press(screen.getByLabelText('Chain mode'));

  it('reminds at any branch in chain mode, without a fixed position', async () => {
    placesService.autocompleteSearch.mockResolvedValue([place('CVS - Main St (24h)', 1)]);
    open({ savedPlaces: saved });
    chainMode();
    expect(screen.queryByText('Gym')).toBeNull();
    await search('cvs', 'Search for a business');
    press('CVS - Main St (24h)');
    press('Save');
    expect(chosen()).toEqual({ name: 'CVS', address: 'Any location', isChain: true, radius: 100 });
  });

  it('can take the business out again', async () => {
    placesService.autocompleteSearch.mockResolvedValue([place('CVS', 1)]);
    open();
    chainMode();
    await search('cvs', 'Search for a business');
    press('CVS');
    fireEvent.press(screen.getByLabelText('Remove CVS'));
    press('Save');
    expect(props.onLocationSelect).not.toHaveBeenCalled();
  });

  it('does not name a place after a business chosen before chain mode was switched off', async () => {
    placesService.autocompleteSearch.mockResolvedValue([place('CVS', 1)]);
    open({ savedPlaces: saved });
    chainMode();
    await search('cvs', 'Search for a business');
    press('CVS');
    chainMode();
    press('Gym');
    press('Save');
    expect(chosen()).toMatchObject({ name: 'Gym', isChain: false });
  });
});
