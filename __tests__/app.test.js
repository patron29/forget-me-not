import React from 'react';
import { Alert, AppRegistry, Dimensions, Linking, Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Location from 'expo-location';
import * as Notifications from 'expo-notifications';
import { render, fireEvent, act, within } from '@testing-library/react-native';
import App from '../App';

jest.mock('react-native-safe-area-context', () => require('react-native-safe-area-context/jest/mock').default);

// The whole app with its real screens, navigation and storage. Only the phone is faked.
const HERE = { latitude: 35.8, longitude: -78.8 };
const reminder = (id, extra = {}) => ({
  id,
  text: `Task ${id}`,
  location: { name: `Shop ${id}`, address: `${id} Main St`, ...HERE, radius: 100, isChain: false },
  completed: false,
  createdAt: '2026-01-01T10:00:00.000Z',
  completedAt: null,
  triggeredCount: 0,
  lastTriggeredAt: null,
  ...extra,
});
const done = (id, completedAt) => reminder(id, { completed: true, completedAt });

let screen;
let alert;
const wait = (ms = 0) => act(async () => { await jest.advanceTimersByTimeAsync(ms); });
const press = async (target) => {
  fireEvent.press(typeof target === 'string' ? screen.getByText(target) : target);
  await wait(50);
};
const open = async (reminders) => {
  if (reminders) await AsyncStorage.setItem('reminders', JSON.stringify(reminders));
  screen = render(<App />);
  await wait(50);
};
const tab = (name) => press(screen.getByRole('button', { name: new RegExp(`^${name}`) }));
const stored = async () => JSON.parse(await AsyncStorage.getItem('reminders'));
const permissions = (foreground, background, notifications) => {
  Location.getForegroundPermissionsAsync = jest.fn(async () => ({ status: foreground }));
  Location.getBackgroundPermissionsAsync = jest.fn(async () => ({ status: background }));
  Notifications.getPermissionsAsync = jest.fn(async () => ({ status: notifications }));
};

beforeEach(async () => {
  jest.useFakeTimers();
  await AsyncStorage.clear();
  jest.clearAllMocks();
  permissions('granted', 'granted', 'granted');
  Location.hasStartedLocationUpdatesAsync = jest.fn(async () => true);
  alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
});
afterEach(() => {
  screen?.unmount();
  jest.restoreAllMocks();
  jest.useRealTimers();
});
const answer = async (label) => {
  const buttons = alert.mock.calls.at(-1)[2];
  await act(async () => buttons.find((b) => b.text === label).onPress());
  await wait(50);
};

it('is what the phone starts', () => {
  const register = jest.spyOn(AppRegistry, 'registerComponent').mockImplementation(() => {});
  require('../index');
  expect(register).toHaveBeenCalledWith('main', expect.any(Function));
});

describe('reminders', () => {
  it('can start from an example, which only fills in the text', async () => {
    await open();
    await press(screen.getByLabelText('Start with: Pick up a prescription'));
    expect(screen.getByLabelText('New reminder').props.value).toBe('Pick up a prescription');
    expect(screen.getByText('Choose a place')).toBeTruthy();
    expect(screen.getByText('0 of 5 free reminders in use')).toBeTruthy();
  });

  it('go from a typed text and a place to the list and the phone', async () => {
    await open();
    expect(screen.getByText('Nothing to remember')).toBeTruthy();
    const field = screen.getByLabelText('New reminder');
    fireEvent(field, 'submitEditing');
    expect(screen.queryByText('Where?')).toBeNull();

    fireEvent.changeText(field, '  Buy milk ');
    await press('Choose a place');
    await press('Use where I am now');
    await press('Save');
    expect(screen.queryByText('Where?')).toBeNull();
    expect(field.props.value).toBe('');
    expect(screen.getByText('1 of 5 free reminders in use')).toBeTruthy();
    expect(await stored()).toMatchObject([{ text: 'Buy milk', location: { name: 'Test Location' } }]);
  });

  it('keep the text when the place picker is closed', async () => {
    await open();
    fireEvent.changeText(screen.getByLabelText('New reminder'), 'Buy milk');
    await press('Choose a place');
    await press(screen.getByLabelText('Close'));
    expect(screen.getByLabelText('New reminder').props.value).toBe('Buy milk');
  });

  it('can be given another text, but not an empty one', async () => {
    await open([reminder('a')]);
    await press('Task a');
    await press('Edit text');
    fireEvent.changeText(screen.getByLabelText('Reminder text'), '   ');
    await press('Save');
    expect(screen.getByLabelText('Reminder text')).toBeTruthy();
    fireEvent.changeText(screen.getByLabelText('Reminder text'), ' New text ');
    await press('Save');
    expect((await stored())[0].text).toBe('New text');

    await press('New text');
    await press('Edit text');
    fireEvent.changeText(screen.getByLabelText('Reminder text'), 'Not this');
    await press('Cancel');
    expect((await stored())[0].text).toBe('New text');
  });

  it('are deleted only after a yes', async () => {
    await open([reminder('a')]);
    await press('Task a');
    await press('Delete');
    expect(await stored()).toHaveLength(1);
    await answer('Delete');
    expect(await stored()).toEqual([]);
  });

  it('can be put back for six seconds after ticking off', async () => {
    await open([reminder('a')]);
    await press(screen.getByLabelText('Done: Task a'));
    await wait(5000);
    expect(screen.getByText('Undo')).toBeTruthy();
    await wait(1500);
    expect(screen.queryByText('Undo')).toBeNull();
    expect((await stored())[0].completed).toBe(true);
  });

  it('stop at five for free and lead to Premium', async () => {
    await open(['a', 'b', 'c', 'd', 'e'].map((id) => reminder(id)));
    expect(screen.getByText('All 5 free reminders are in use')).toBeTruthy();
    fireEvent.changeText(screen.getByLabelText('New reminder'), 'Sixth');
    await press('Choose a place');
    expect(alert.mock.calls[0][0]).toBe('Five is the free limit');
    expect(screen.queryByText('Where?')).toBeNull();
    await answer('See Premium');
    expect(screen.getByText('Premium is not on sale yet.')).toBeTruthy();
    await press(screen.getAllByLabelText('Close').at(-1));
    await press('Need more than five?');
    expect(screen.getByText('Premium is not on sale yet.')).toBeTruthy();
  });
});

describe('the warning about permissions', () => {
  it.each([
    [['denied', 'denied', 'granted'], /Location access is off/],
    [['granted', 'denied', 'granted'], /While Using/],
    [['granted', 'granted', 'denied'], /Notifications are off/],
  ])('for %j opens the settings', async (state, text) => {
    permissions(...state);
    const settings = jest.spyOn(Linking, 'openSettings').mockRejectedValue(new Error('no'));
    await open([reminder('a')]);
    expect(screen.getByText(text)).toBeTruthy();
    await press('Open Settings');
    expect(settings).toHaveBeenCalledTimes(1);
    expect(alert.mock.calls[0][0]).toBe('Unable to open Settings');
  });

  it('asks when nobody has asked yet, and goes away', async () => {
    permissions('undetermined', 'undetermined', 'undetermined');
    await open([reminder('a')]);
    await press('Allow location');
    await answer('Continue');
    expect(Location.requestBackgroundPermissionsAsync).toHaveBeenCalledTimes(1);
    expect(screen.queryByText('Allow location')).toBeNull();
  });

  it('is absent while there is nothing to remind about', async () => {
    permissions('undetermined', 'undetermined', 'undetermined');
    await open();
    expect(screen.queryByText('Allow location')).toBeNull();
  });
});

describe('Places', () => {
  it('groups open reminders by place, in order of name', async () => {
    const gym = { name: 'Gym', address: '2 Side St', ...HERE };
    await open([
      reminder('z', { location: { name: 'Zoo', isChain: true } }),
      reminder('a', { location: gym }),
      reminder('b', { location: gym }),
      done('c', '2026-01-02T00:00:00.000Z'),
    ]);
    await tab('Places');
    const names = screen.getAllByRole('header').map((h) => h.props.children);
    expect(names.slice(names.indexOf('Places'))).toEqual(['Places', 'Gym', 'Zoo']);
    await press(screen.getAllByLabelText('Done: Task a').at(-1));
    await press(screen.getAllByText('Task b').at(-1));
    await press(screen.getAllByText('Delete').at(-1));
    await answer('Delete');
    const left = await stored();
    expect(left.map((r) => [r.id, r.completed])).toEqual([['z', false], ['a', true], ['c', true]]);
  });

  it.each(['first', 'last'])('opens with an old reminder, %s in the list, whose place has no name', async (where) => {
    const nameless = reminder('a', { location: { ...HERE } });
    await open(where === 'first' ? [nameless, reminder('b')] : [reminder('b'), nameless]);
    await tab('Places');
    expect(screen.queryByText('Something went wrong')).toBeNull();
    expect(screen.getAllByText('Task a').length).toBeGreaterThan(0);
  });

  it('says so when there are none', async () => {
    await open();
    await tab('Places');
    expect(screen.getByText('No places yet')).toBeTruthy();
  });
});

describe('Done', () => {
  it('filters by whole days of the phone, newest first', async () => {
    // Half past midnight, local time
    jest.setSystemTime(new Date(2026, 2, 9, 0, 30));
    await open([
      done('lastMonth', new Date(2026, 1, 6, 23, 59).toISOString()),
      done('thirty', new Date(2026, 1, 7, 0, 0).toISOString()),
      done('lateYesterday', new Date(2026, 2, 8, 23, 59).toISOString()),
      done('week', new Date(2026, 2, 2, 0, 0).toISOString()),
      done('today', new Date(2026, 2, 9, 0, 0).toISOString()),
      done('undated', null),
      done('damaged', '0000 not a date'),
    ]);
    await tab('Done');
    const shown = () => screen.getAllByText(/^Task /).map((t) => t.props.children.slice(5));
    expect(shown()).toEqual(['today', 'lateYesterday', 'week', 'thirty', 'lastMonth', 'damaged', 'undated']);
    await press('Today');
    expect(shown()).toEqual(['today']);
    await press('7 days');
    expect(shown()).toEqual(['today', 'lateYesterday', 'week']);
    await press('30 days');
    expect(shown()).toEqual(['today', 'lateYesterday', 'week', 'thirty']);
  });

  it('puts one back, deletes one, and says when a period is empty', async () => {
    await open([done('a', '2020-01-01T00:00:00.000Z'), done('b', '2020-01-02T00:00:00.000Z'), done('c', '2020-01-03T00:00:00.000Z')]);
    await tab('Done');
    await press('Today');
    expect(screen.getByText('Nothing in this period')).toBeTruthy();
    await press('All');
    await press(screen.getByLabelText('Put back: Task a'));
    await press('Task b');
    await press('Delete');
    await answer('Delete');
    expect((await stored()).map((r) => [r.id, r.completed])).toEqual([['a', false], ['c', true]]);
  });

  it('deletes all finished reminders after a yes, and no open ones', async () => {
    await open([done('a', '2026-01-01T00:00:00.000Z'), reminder('open')]);
    await tab('Done');
    await press('Delete all');
    expect(alert.mock.calls[0][1]).toBe('1 reminder will be gone for good.');
    await answer('Delete all');
    expect((await stored()).map((r) => r.id)).toEqual(['open']);
    expect(screen.getByText('Nothing done yet')).toBeTruthy();
  });
});

describe('Settings', () => {
  it('keeps the chosen appearance after a restart', async () => {
    await open();
    await tab('Settings');
    await press('Dark');
    screen.unmount();
    await open();
    await tab('Settings');
    expect(screen.getByRole('radio', { name: 'Dark' }).props.accessibilityState.checked).toBe(true);
  });

  it.each([['Terms of Service', /agree to be bound/], ['Privacy Policy', /Your privacy is important/]])(
    'opens the %s and goes back',
    async (title, text) => {
      await open();
      await tab('Settings');
      await press(title);
      expect(screen.getByText(text)).toBeTruthy();
      const header = screen.getAllByText(title).at(-1).parent.parent.parent;
      await press(within(header).UNSAFE_getAllByProps({ name: 'arrow-back' })[0]);
      expect(screen.queryByText(text)).toBeNull();
    }
  );

  it('leads to Premium', async () => {
    await open();
    await tab('Settings');
    await press('See Premium');
    expect(screen.getByText('Premium is not on sale yet.')).toBeTruthy();
  });

  it('writes to support, and says so when there is no mail app', async () => {
    const openURL = jest.spyOn(Linking, 'openURL').mockRejectedValue(new Error('no app'));
    await open();
    await tab('Settings');
    await press('Contact support');
    expect(openURL.mock.calls[0][0]).toMatch(/^mailto:/);
    expect(alert.mock.calls[0][0]).toBe('Unable to Open Link');
  });

  it('offers rating only where there is a store page', async () => {
    const openURL = jest.spyOn(Linking, 'openURL').mockResolvedValue(true);
    await open();
    await tab('Settings');
    expect(screen.queryByText('Rate the app')).toBeNull();
    screen.unmount();
    const realOS = Platform.OS;
    Platform.OS = 'android';
    try {
      await open();
      await tab('Settings');
      await press('Rate the app');
      expect(openURL.mock.calls[0][0]).toContain('play.google.com');
    } finally {
      screen.unmount();
      Platform.OS = realOS;
    }
  });
});

it('shows every tab beside the screen on a wide window', async () => {
  const phone = Dimensions.get('window');
  Dimensions.set({ window: { ...phone, width: 1024, height: 768 } });
  try {
    await open([reminder('a')]);
    await tab('Places');
    expect(screen.getAllByText('Shop a').length).toBeGreaterThan(0);
  } finally {
    Dimensions.set({ window: phone });
  }
});
