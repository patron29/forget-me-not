import React from 'react';
import { Alert, AppState, Text } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { render, act, waitFor } from '@testing-library/react-native';
import * as Location from 'expo-location';
import * as Notifications from 'expo-notifications';
import { checkChainProximity } from '../src/services/placesService';
import { ReminderProvider, useReminders } from '../src/utils/ReminderContext';
import { useSubscription } from '../src/utils/SubscriptionContext';

jest.mock('../src/services/placesService', () => ({ checkChainProximity: jest.fn() }));
jest.mock('../src/utils/SubscriptionContext', () => ({
  ...jest.requireActual('../src/utils/SubscriptionContext'),
  useSubscription: jest.fn(),
}));

// Kept before any test clears the mocks.
const notificationHandler = Notifications.setNotificationHandler.mock.calls[0][0];

const MINUTE = 60 * 1000;
const HERE = { latitude: 35.8, longitude: -78.8 };
/** About 1.1 km north. */
const AWAY = { latitude: 35.81, longitude: -78.8 };
const reminder = (id, extra = {}) => ({
  id,
  text: `Task ${id}`,
  location: { name: 'Shop', address: '', ...HERE, radius: 100, isChain: false },
  completed: false,
  createdAt: '2026-01-01T10:00:00.000Z',
  completedAt: null,
  triggeredCount: 0,
  lastTriggeredAt: null,
  ...extra,
});

// The app remembers what fired until it is closed. Each test starts an hour
// after the last, so a reminder is due again. Only the date is fake.
let hours = 0;
beforeEach(() => {
  hours += 1;
  jest.useFakeTimers({
    now: Date.now() + hours * 60 * 60 * 1000,
    doNotFake: ['nextTick', 'queueMicrotask', 'setImmediate', 'clearImmediate', 'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'performance'],
  });
});
afterEach(() => jest.useRealTimers());

let context;
const Probe = () => {
  context = useReminders();
  return <Text>{context.reminders.map((r) => r.id).join(',')}</Text>;
};
const stored = async () => JSON.parse(await AsyncStorage.getItem('reminders'));
const settle = () => act(async () => { await new Promise((resolve) => setTimeout(resolve, 0)); });

let onAppState;
const comeBack = async (state = 'active') => {
  await act(async () => onAppState(state));
  await settle();
};
const setPermissions = (foreground, background, notifications) => {
  Location.getForegroundPermissionsAsync = jest.fn(async () => ({ status: foreground }));
  Location.getBackgroundPermissionsAsync = jest.fn(async () => ({ status: background }));
  Notifications.getPermissionsAsync = jest.fn(async () => ({ status: notifications }));
};
const open = async (saved) => {
  if (saved !== undefined) {
    await AsyncStorage.setItem('reminders', typeof saved === 'string' ? saved : JSON.stringify(saved));
  }
  const screen = render(
    <ReminderProvider>
      <Probe />
    </ReminderProvider>
  );
  await settle();
  return screen;
};
const bodies = () => Notifications.scheduleNotificationAsync.mock.calls.map(([n]) => n.content.body);

beforeEach(async () => {
  jest.restoreAllMocks();
  await AsyncStorage.clear();
  jest.clearAllMocks();
  useSubscription.mockReturnValue({ isPremium: false });
  checkChainProximity.mockResolvedValue(null);
  Notifications.scheduleNotificationAsync.mockResolvedValue('id');
  let running = false;
  Location.startLocationUpdatesAsync.mockImplementation(async () => { running = true; });
  Location.stopLocationUpdatesAsync.mockImplementation(async () => { running = false; });
  Location.hasStartedLocationUpdatesAsync = jest.fn(async () => running);
  setPermissions('granted', 'granted', 'granted');
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_event, listener) => {
    onAppState = listener;
    return { remove: jest.fn() };
  });
});

describe('saved reminders', () => {
  it('come back after a restart', async () => {
    const first = await open();
    await act(async () => { await context.addReminder('Milk', { name: 'Shop', ...HERE }); });
    await settle();
    first.unmount();

    await open();
    expect(context.reminders).toHaveLength(1);
    expect(context.reminders[0]).toMatchObject({
      text: 'Milk',
      completed: false,
      triggeredCount: 0,
      location: { name: 'Shop', address: '', radius: 100, isChain: false, ...HERE },
    });
  });

  it.each([
    ['cut off halfway', '[{"id":"a"'],
    ['of another shape', '{"id":"a"}'],
  ])('start empty when the stored text is %s', async (_name, text) => {
    await open(text);
    expect(context.reminders).toEqual([]);
  });

  it('keep the good entries of a list with damaged ones', async () => {
    await open([null, { id: 'no place' }, reminder('good')]);
    expect(context.reminders.map((r) => r.id)).toEqual(['good']);
  });

  it('are read a second time when the phone fails once', async () => {
    await AsyncStorage.setItem('reminders', JSON.stringify([reminder('a')]));
    jest.spyOn(AsyncStorage, 'getItem').mockRejectedValueOnce(new Error('busy'));
    await open();
    await waitFor(() => expect(context.reminders).toHaveLength(1));
  });

  it('are not overwritten when they cannot be read, and come back later', async () => {
    await AsyncStorage.setItem('reminders', JSON.stringify([reminder('old')]));
    const read = jest.spyOn(AsyncStorage, 'getItem').mockRejectedValue(new Error('broken'));
    await open();
    await waitFor(() => expect(console.error).toHaveBeenCalledWith('Error loading reminders:', expect.any(Error)));
    await act(async () => { await context.addReminder('New', { name: 'Shop', ...HERE }); });
    await settle();
    // Still broken on the first return to the app
    await comeBack();
    read.mockRestore();
    expect((await stored()).map((r) => r.id)).toEqual(['old']);

    await comeBack();
    expect(context.reminders.map((r) => r.text)).toEqual(['New', 'Task old']);
    expect((await stored()).map((r) => r.text)).toEqual(['New', 'Task old']);
  });

  it('stay on screen when saving fails', async () => {
    await open();
    jest.spyOn(AsyncStorage, 'setItem').mockRejectedValue(new Error('full'));
    await act(async () => { await context.addReminder('Milk', { name: 'Shop', ...HERE }); });
    await settle();
    expect(context.reminders).toHaveLength(1);
    expect(console.error).toHaveBeenCalledWith('Error saving reminders:', expect.any(Error));
  });
});

describe('returning to the app', () => {
  it('takes over newer reminder times and keeps changes made on screen', async () => {
    await open([reminder('a'), reminder('b', { triggeredCount: 4, lastTriggeredAt: '2026-01-05T00:00:00.000Z' })]);
    // The background task wrote these while the app was away.
    await AsyncStorage.setItem(
      'reminders',
      JSON.stringify([
        reminder('a', { text: 'Stale text', triggeredCount: 1, lastTriggeredAt: '2026-01-06T00:00:00.000Z' }),
        reminder('b', { triggeredCount: 3, lastTriggeredAt: '2026-01-04T00:00:00.000Z' }),
        reminder('deleted on screen'),
      ])
    );
    await comeBack();
    expect(context.reminders).toEqual([
      reminder('a', { triggeredCount: 1, lastTriggeredAt: '2026-01-06T00:00:00.000Z' }),
      reminder('b', { triggeredCount: 4, lastTriggeredAt: '2026-01-05T00:00:00.000Z' }),
    ]);
  });

  it('ignores a damaged reminder time', async () => {
    await open([reminder('a', { lastTriggeredAt: '2026-01-05T00:00:00.000Z' })]);
    await AsyncStorage.setItem('reminders', JSON.stringify([reminder('a', { lastTriggeredAt: 'yesterday' })]));
    await comeBack();
    expect(context.reminders[0].lastTriggeredAt).toBe('2026-01-05T00:00:00.000Z');
  });

  it('keeps what is on screen when storage is empty', async () => {
    await open([reminder('a')]);
    await AsyncStorage.removeItem('reminders');
    await comeBack();
    expect(context.reminders).toHaveLength(1);
  });

  it('notices permissions changed in the system settings, but not on the way out', async () => {
    await open();
    setPermissions('denied', 'denied', 'denied');
    await comeBack('background');
    expect(context.locationPermission).toBe('full');
    await comeBack();
    expect(context.locationPermission).toBe('denied');
    expect(context.notificationPermission).toBe('denied');
  });
});

describe('permissions', () => {
  it.each([
    ['granted', 'granted', 'full'],
    ['granted', 'denied', 'foreground'],
    ['denied', 'denied', 'denied'],
    ['undetermined', 'undetermined', 'undetermined'],
  ])('location %s, in the background %s, counts as %s', async (foreground, background, expected) => {
    setPermissions(foreground, background, 'undetermined');
    await open();
    expect(context.locationPermission).toBe(expected);
    expect(context.notificationPermission).toBeNull();
  });

  it('stay unknown when the system cannot say', async () => {
    Location.getForegroundPermissionsAsync = jest.fn(async () => { throw new Error('no module'); });
    await open();
    expect(context.locationPermission).toBeNull();
  });

  const answers = (foreground, background, notifications) => {
    Location.requestForegroundPermissionsAsync.mockResolvedValueOnce({ status: foreground });
    Location.requestBackgroundPermissionsAsync.mockResolvedValueOnce({ status: background });
    Notifications.requestPermissionsAsync.mockResolvedValueOnce({ status: notifications });
    jest.spyOn(Alert, 'alert').mockImplementation((_t, _m, buttons) => buttons[1].onPress());
  };
  afterEach(() => {
    Location.requestForegroundPermissionsAsync.mockReset().mockResolvedValue({ status: 'granted' });
    Location.requestBackgroundPermissionsAsync.mockReset().mockResolvedValue({ status: 'granted' });
    Notifications.requestPermissionsAsync.mockReset().mockResolvedValue({ status: 'granted' });
  });

  it('records a refusal and never asks for the background after it', async () => {
    setPermissions('undetermined', 'undetermined', 'undetermined');
    await open();
    answers('denied', 'granted', 'denied');
    await act(async () => { await context.requestPermissions(); });
    expect(context.locationPermission).toBe('denied');
    expect(context.notificationPermission).toBe('denied');
    expect(Location.requestBackgroundPermissionsAsync).not.toHaveBeenCalled();
  });

  it('records "only while using the app" and does not start tracking', async () => {
    setPermissions('undetermined', 'undetermined', 'undetermined');
    await open();
    answers('granted', 'denied', 'granted');
    await act(async () => { await context.addReminder('Milk', { name: 'Shop', ...HERE }); });
    await settle();
    expect(context.locationPermission).toBe('foreground');
    expect(Location.startLocationUpdatesAsync).not.toHaveBeenCalled();
  });

  it('counts as refused when asking fails', async () => {
    setPermissions('undetermined', 'undetermined', 'undetermined');
    await open();
    answers('granted', 'granted', 'granted');
    Location.requestForegroundPermissionsAsync.mockReset().mockRejectedValue('no usage text');
    await act(async () => { await context.requestPermissions(); });
    expect(context.locationPermission).toBe('denied');
  });

  it('are not asked again when all were given', async () => {
    await open();
    const alert = jest.spyOn(Alert, 'alert');
    await act(async () => { await context.addReminder('Milk', { name: 'Shop', ...HERE }); });
    expect(alert).not.toHaveBeenCalled();
    expect(Location.requestForegroundPermissionsAsync).not.toHaveBeenCalled();
  });
});

describe('location tracking', () => {
  it('starts once for several reminders', async () => {
    await open([reminder('a'), reminder('b')]);
    await act(async () => { await context.addReminder('Milk', { name: 'Shop', ...HERE }); });
    await settle();
    expect(Location.startLocationUpdatesAsync).toHaveBeenCalledTimes(1);
  });

  it('is not started again when it still runs from before a restart', async () => {
    Location.hasStartedLocationUpdatesAsync = jest.fn(async () => true);
    await open([reminder('a')]);
    expect(Location.startLocationUpdatesAsync).not.toHaveBeenCalled();
  });

  it('does not run without reminders', async () => {
    await open();
    expect(Location.startLocationUpdatesAsync).not.toHaveBeenCalled();
  });

  it('stops when the last open reminder is done', async () => {
    await open([reminder('a'), reminder('b')]);
    await act(async () => context.toggleReminder('a'));
    await settle();
    expect(Location.stopLocationUpdatesAsync).not.toHaveBeenCalled();
    await act(async () => context.deleteReminder('b'));
    await settle();
    expect(Location.stopLocationUpdatesAsync).toHaveBeenCalledTimes(1);
  });

  it('leaves the reminders alone when the system refuses to start or stop', async () => {
    Location.startLocationUpdatesAsync.mockRejectedValueOnce(new Error('no service'));
    await open([reminder('a')]);
    expect(console.error).toHaveBeenCalledWith('Error setting up geofencing:', expect.any(Error));
    expect(context.reminders).toHaveLength(1);

    await act(async () => { await context.addReminder('Milk', { name: 'Shop', ...HERE }); });
    await settle();
    Location.hasStartedLocationUpdatesAsync = jest.fn(async () => { throw new Error('gone'); });
    await act(async () => context.reminders.forEach((r) => context.toggleReminder(r.id)));
    await settle();
    expect(console.error).toHaveBeenCalledWith('Error stopping geofencing:', expect.any(Error));
    expect(context.getCompletedReminders()).toHaveLength(2);
  });
});

describe('limits of the free app', () => {
  const add = async (location) => {
    let result;
    await act(async () => { result = await context.addReminder('Milk', location); });
    return result;
  };
  const five = Array.from({ length: 5 }, (_, i) => reminder(String(i)));

  it('allows five open reminders, and another once one is done', async () => {
    await open(five);
    expect(context.canAddReminder()).toBe(false);
    expect(context.getReminderUsage()).toEqual({ active: 5, limit: 5, remaining: 0, isPremium: false });
    expect(await add({ name: 'Shop', ...HERE })).toMatchObject({ error: 'UPGRADE_REQUIRED' });
    expect(context.reminders).toHaveLength(5);

    await act(async () => context.toggleReminder('0'));
    expect(context.canAddReminder()).toBe(true);
    expect(await add({ name: 'Shop', ...HERE })).toMatchObject({ text: 'Milk' });
  });

  it('refuses chains and several places', async () => {
    await open();
    expect(await add({ name: 'CVS', isChain: true })).toMatchObject({ error: 'PREMIUM_FEATURE', feature: 'chain_mode' });
    expect(
      await add({ name: 'Either', ...HERE, locations: [{ name: 'A', ...HERE }, { name: 'B', ...AWAY }] })
    ).toMatchObject({ error: 'PREMIUM_FEATURE', feature: 'multi_location' });
    expect(context.reminders).toEqual([]);
  });

  it('has none of these with Premium', async () => {
    useSubscription.mockReturnValue({ isPremium: true });
    await open(five);
    expect(context.canAddReminder()).toBe(true);
    expect(context.getReminderUsage()).toMatchObject({ limit: Infinity, remaining: Infinity });
    const added = await add({ name: 'CVS', isChain: true, radius: 200 });
    expect(added.location).toMatchObject({ isChain: true, radius: 200 });
  });

  it('counts as free when there is no subscription to ask', async () => {
    useSubscription.mockImplementation(() => { throw new Error('no provider'); });
    await open();
    expect(context.isPremium).toBe(false);
  });
});

describe('changing reminders', () => {
  it('ticks off with the time, and clears the time when put back', async () => {
    await open([reminder('a'), reminder('b')]);
    const before = Date.now();
    await act(async () => context.toggleReminder('a'));
    const [done] = context.getCompletedReminders();
    expect(done.id).toBe('a');
    expect(Date.parse(done.completedAt)).toBeGreaterThanOrEqual(before);
    expect(context.getActiveReminders().map((r) => r.id)).toEqual(['b']);
    await act(async () => context.toggleReminder('a'));
    expect(context.reminders.find((r) => r.id === 'a')).toMatchObject({ completed: false, completedAt: null });
  });

  it('edits and deletes only the one that was meant, and saves it', async () => {
    await open([reminder('a'), reminder('b'), reminder('c')]);
    await act(async () => context.updateReminder('b', { text: 'New text' }));
    await act(async () => context.deleteReminder('c'));
    await settle();
    expect((await stored()).map((r) => [r.id, r.text])).toEqual([['a', 'Task a'], ['b', 'New text']]);
  });

  it('finds reminders by part of the place name', async () => {
    await open([reminder('a'), reminder('b', { location: { name: 'Gym', ...HERE } })]);
    expect(context.getRemindersByLocation('gY').map((r) => r.id)).toEqual(['b']);
  });
});

describe('arriving while the app is open', () => {
  const arrive = (coords = HERE) => act(async () => { await context.checkProximity(coords); });

  it('reminds once, with the text and place, and counts it', async () => {
    await open([reminder('a')]);
    await arrive(AWAY);
    expect(bodies()).toEqual([]);
    await arrive();
    await arrive();
    expect(bodies()).toEqual(['Task a at Shop']);
    expect(context.reminders[0].triggeredCount).toBe(1);
  });

  it('reminds again only after 15 minutes', async () => {
    const ago = (minutes) => new Date(Date.now() - minutes * MINUTE).toISOString();
    await open([reminder('early', { lastTriggeredAt: ago(14) }), reminder('due', { lastTriggeredAt: ago(16) })]);
    await arrive();
    expect(bodies()).toEqual(['Task due at Shop']);
  });

  it('says nothing about finished reminders', async () => {
    await open([reminder('a', { completed: true })]);
    await arrive();
    expect(bodies()).toEqual([]);
  });

  it('names the one of several places that was reached', async () => {
    const locations = [{ name: 'North', address: '9 Up St', ...AWAY }, { name: 'South', address: '', ...HERE }];
    await open([reminder('a', { location: { name: 'Either', ...HERE, radius: 100, locations } })]);
    await arrive(AWAY);
    expect(bodies()).toEqual(['Task a at North (9 Up St)']);
  });

  it('asks for a chain only when it is due, and names the branch', async () => {
    const chain = { name: 'CVS', isChain: true, radius: 100 };
    await open([
      reminder('waiting', { location: chain, lastTriggeredAt: new Date().toISOString() }),
      reminder('due', { location: chain }),
    ]);
    await arrive();
    expect(checkChainProximity).toHaveBeenCalledTimes(1);
    expect(checkChainProximity).toHaveBeenCalledWith(HERE.latitude, HERE.longitude, 'CVS', 5000, 100);
    expect(bodies()).toEqual([]);

    checkChainProximity.mockResolvedValue({ name: 'CVS', address: '5 Oak St', ...HERE });
    await arrive();
    expect(bodies()).toEqual(['Task due at CVS (5 Oak St)']);
  });

  it('survives a lookup or a notification that fails', async () => {
    await open([reminder('chain', { location: { name: 'CVS', isChain: true } })]);
    checkChainProximity.mockRejectedValueOnce(new Error('offline'));
    await arrive();
    expect(console.error).toHaveBeenCalledWith('Error checking proximity:', expect.any(Error));

    checkChainProximity.mockResolvedValue({ name: 'CVS', ...HERE });
    Notifications.scheduleNotificationAsync.mockRejectedValueOnce(new Error('refused'));
    await arrive();
    expect(console.error).toHaveBeenCalledWith('Error sending notification:', expect.any(Error));
  });
});

it('shows and sounds a reminder that arrives while the app is open', async () => {
  expect(await notificationHandler.handleNotification()).toMatchObject({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
  });
});

it('cannot be used outside its provider', () => {
  expect(() => render(<Probe />)).toThrow('useReminders must be used within a ReminderProvider');
});
