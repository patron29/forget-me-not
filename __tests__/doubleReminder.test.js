import React from 'react';
import { AppState } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { render, act } from '@testing-library/react-native';
import * as Location from 'expo-location';
import * as Notifications from 'expo-notifications';
import * as TaskManager from 'expo-task-manager';
import { checkChainProximity } from '../src/services/placesService';
import { ReminderProvider, useReminders } from '../src/utils/ReminderContext';

jest.mock('../src/services/placesService', () => ({ checkChainProximity: jest.fn() }));

// The task the phone runs, also while the app is open.
const [, runTask] = TaskManager.defineTask.mock.calls[0];

const MINUTE = 60 * 1000;
const HERE = { latitude: 35.8, longitude: -78.8 };
const AWAY = { latitude: 35.81, longitude: -78.8 };
const shop = { name: 'Shop', address: '', ...HERE, radius: 100, isChain: false };
const gym = { ...shop, name: 'Gym', ...AWAY };
const chain = { name: 'CVS', isChain: true, radius: 100 };

// The app remembers what fired until it is closed, so each test has its own ids.
let run = 0;
const idOf = (name) => `${name}-${run}`;
const reminder = (name, extra = {}) => ({
  id: idOf(name),
  text: name,
  location: shop,
  completed: false,
  createdAt: '2026-01-01T10:00:00.000Z',
  completedAt: null,
  triggeredCount: 0,
  lastTriggeredAt: null,
  ...extra,
});
const save = (value) => AsyncStorage.setItem('reminders', JSON.stringify(value));
const stored = async (name) =>
  JSON.parse(await AsyncStorage.getItem('reminders')).find((r) => r.id === idOf(name));
const arrive = (coords = HERE) => runTask({ data: { locations: [{ coords }] }, error: null });
const shown = () => Notifications.scheduleNotificationAsync.mock.calls.map(([n]) => n.content.body.split(' at ')[0]);
/** Holds an answer back until the test gives it. */
const hold = (mock) => {
  const waiting = [];
  mock.mockImplementation(() => new Promise((resolve, reject) => waiting.push({ resolve, reject })));
  return waiting;
};
const settle = () => act(async () => { await new Promise((resolve) => setTimeout(resolve, 5)); });

beforeEach(async () => {
  run += 1;
  await AsyncStorage.clear();
  checkChainProximity.mockReset().mockResolvedValue(null);
  Notifications.scheduleNotificationAsync.mockReset().mockResolvedValue('id');
});
afterEach(() => {
  jest.restoreAllMocks();
  jest.useRealTimers();
});

describe('positions that arrive at the same time', () => {
  it('remind once', async () => {
    await save([reminder('milk')]);
    await Promise.all([arrive(), arrive(), arrive()]);
    expect(shown()).toEqual(['milk']);
    expect((await stored('milk')).triggeredCount).toBe(1);
  });

  it('remind once at a chain, however slow the lookups are', async () => {
    const lookups = hold(checkChainProximity);
    await save([reminder('pills', { location: chain })]);
    const checks = [arrive(), arrive()];
    await settle();
    lookups.forEach(({ resolve }) => resolve({ name: 'CVS', ...HERE }));
    await Promise.all(checks);
    expect(shown()).toEqual(['pills']);
    expect((await stored('pills')).triggeredCount).toBe(1);
  });

  it('remind once at a chain when one lookup ends long after the other', async () => {
    const lookups = hold(checkChainProximity);
    await save([reminder('pills', { location: chain })]);
    const checks = [arrive(), arrive()];
    await settle();
    lookups[0].resolve({ name: 'CVS', ...HERE });
    await checks[0];
    lookups[1].resolve({ name: 'CVS', ...HERE });
    await checks[1];
    expect(shown()).toEqual(['pills']);
  });

  it('both keep the time of their own reminder', async () => {
    await save([reminder('milk'), reminder('towel', { location: gym })]);
    await Promise.all([arrive(HERE), arrive(AWAY)]);
    expect(shown().sort()).toEqual(['milk', 'towel']);
    expect(await stored('milk')).toMatchObject({ triggeredCount: 1, lastTriggeredAt: expect.any(String) });
    expect(await stored('towel')).toMatchObject({ triggeredCount: 1, lastTriggeredAt: expect.any(String) });
  });

  it('leave a reminder due when it could not be shown', async () => {
    const notifications = hold(Notifications.scheduleNotificationAsync);
    await save([reminder('milk')]);
    const checks = [arrive(), arrive()];
    await settle();
    notifications.forEach(({ reject }) => reject(new Error('refused')));
    await Promise.all(checks);
    expect(await stored('milk')).toMatchObject({ triggeredCount: 0, lastTriggeredAt: null });

    Notifications.scheduleNotificationAsync.mockReset().mockResolvedValue('id');
    await arrive();
    expect(shown()).toEqual(['milk']);
  });

  it('do not repeat a reminder whose time could not be saved', async () => {
    await save([reminder('milk')]);
    const write = jest.spyOn(AsyncStorage, 'setItem').mockRejectedValue(new Error('full'));
    await arrive();
    write.mockRestore();
    await arrive();
    expect(shown()).toEqual(['milk']);
  });

  it('spend no second paid lookup on a chain whose time could not be saved', async () => {
    checkChainProximity.mockResolvedValue({ name: 'CVS', ...HERE });
    await save([reminder('pills', { location: chain })]);
    const write = jest.spyOn(AsyncStorage, 'setItem').mockRejectedValue(new Error('full'));
    await arrive();
    write.mockRestore();
    await arrive();
    expect(checkChainProximity).toHaveBeenCalledTimes(1);
  });
});

describe('while the app is open', () => {
  let context;
  const Probe = () => {
    context = useReminders();
    return null;
  };
  let screen;
  const open = () => {
    const granted = async () => ({ status: 'granted' });
    Location.getForegroundPermissionsAsync = jest.fn(granted);
    Location.getBackgroundPermissionsAsync = jest.fn(granted);
    Location.hasStartedLocationUpdatesAsync = jest.fn(async () => true);
    Notifications.getPermissionsAsync = jest.fn(granted);
    screen = render(
      <ReminderProvider>
        <Probe />
      </ReminderProvider>
    );
  };
  const change = async (action) => {
    await act(async () => { action(); });
    await settle();
  };
  afterEach(() => screen.unmount());

  it('a change on screen keeps when another reminder fired', async () => {
    await save([reminder('milk', { triggeredCount: 2 }), reminder('towel', { location: gym })]);
    open();
    await settle();
    await arrive();
    const { lastTriggeredAt } = await stored('milk');
    await change(() => context.toggleReminder(idOf('towel')));

    expect(await stored('milk')).toMatchObject({ triggeredCount: 3, lastTriggeredAt });
    expect((await stored('towel')).completed).toBe(true);
    await arrive();
    expect(shown()).toEqual(['milk']);
  });

  it('a change to the reminder itself keeps when it fired', async () => {
    await save([reminder('milk')]);
    open();
    await settle();
    await arrive();
    await change(() => context.updateReminder(idOf('milk'), { text: 'oat milk' }));
    expect(await stored('milk')).toMatchObject({ text: 'oat milk', triggeredCount: 1 });
    await arrive();
    expect(shown()).toEqual(['milk']);
  });

  it('a change during a slow lookup is kept, and so is the time', async () => {
    const lookups = hold(checkChainProximity);
    await save([reminder('pills', { location: chain }), reminder('towel', { location: gym })]);
    open();
    await settle();
    const check = arrive();
    await settle();
    await change(() => context.deleteReminder(idOf('towel')));
    lookups[0].resolve({ name: 'CVS', ...HERE });
    await check;
    await change(() => context.updateReminder(idOf('pills'), { text: 'refill' }));
    expect(await stored('towel')).toBeUndefined();
    expect(await stored('pills')).toMatchObject({ text: 'refill', triggeredCount: 1 });
  });

  it('opening the app just as a reminder fires keeps the time', async () => {
    await save([reminder('milk')]);
    // The app has read the reminders, but not taken them over, when one fires.
    const before = await AsyncStorage.getItem('reminders');
    const answers = [];
    jest.spyOn(AsyncStorage, 'getItem').mockImplementationOnce(() => new Promise((resolve) => answers.push(resolve)));
    open();
    await arrive();
    await act(async () => answers[0](before));
    await settle();
    expect(await stored('milk')).toMatchObject({ triggeredCount: 1 });
    await arrive();
    expect(shown()).toEqual(['milk']);
  });

  it('still reminds again every 15 minutes for whoever stays', async () => {
    const start = Date.now();
    const at = async (minutes) => {
      jest.setSystemTime(start + minutes * MINUTE);
      await arrive();
      await change(() => context.updateReminder(idOf('towel'), { text: `after ${minutes}` }));
    };
    await save([reminder('milk'), reminder('towel', { location: gym })]);
    open();
    await settle();
    // Only the date is fake
    jest.useFakeTimers({
      now: start,
      doNotFake: ['nextTick', 'queueMicrotask', 'setImmediate', 'clearImmediate', 'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'performance'],
    });
    for (const minutes of [0, 5, 14, 15, 20, 30]) await at(minutes);
    expect(shown()).toEqual(['milk', 'milk', 'milk']);
    expect(await stored('milk')).toMatchObject({
      triggeredCount: 3,
      lastTriggeredAt: new Date(start + 30 * MINUTE).toISOString(),
    });
  });

  it('two checks from the app itself remind once', async () => {
    await save([reminder('milk')]);
    open();
    await settle();
    await act(async () => { await Promise.all([context.checkProximity(HERE), context.checkProximity(HERE)]); });
    await settle();
    expect(shown()).toEqual(['milk']);
    expect(context.reminders[0].triggeredCount).toBe(1);
    expect((await stored('milk')).triggeredCount).toBe(1);
  });

  it('a check from the app and one from the task remind once', async () => {
    await save([reminder('milk')]);
    open();
    await settle();
    await arrive();
    await act(async () => { await context.checkProximity(HERE); });
    expect(shown()).toEqual(['milk']);
  });

  it('a check from the app spends no paid lookup on a chain that just fired', async () => {
    checkChainProximity.mockResolvedValue({ name: 'CVS', ...HERE });
    await save([reminder('pills', { location: chain })]);
    open();
    await settle();
    await arrive();
    await act(async () => { await context.checkProximity(HERE); });
    expect(checkChainProximity).toHaveBeenCalledTimes(1);
  });

  it('a newer time and count that are already stored win', async () => {
    let onAppState;
    jest.spyOn(AppState, 'addEventListener').mockImplementation((_event, listener) => {
      onAppState = listener;
      return { remove: jest.fn() };
    });
    await save([reminder('milk')]);
    open();
    await settle();
    await arrive();
    const later = { triggeredCount: 5, lastTriggeredAt: new Date(Date.now() + MINUTE).toISOString() };
    await save([reminder('milk', later)]);
    await change(() => onAppState('active'));
    await change(() => context.updateReminder(idOf('milk'), { text: 'oat milk' }));
    expect(await stored('milk')).toMatchObject({ text: 'oat milk', ...later });
  });

  it('reminds of a place with an empty list of places', async () => {
    await save([reminder('milk', { location: { ...shop, locations: [] } })]);
    open();
    await settle();
    await act(async () => { await context.checkProximity(HERE); });
    expect(shown()).toEqual(['milk']);
  });
});

it('reminds of a place with an empty list of places when the app is closed', async () => {
  await save([reminder('milk', { location: { ...shop, locations: [] } })]);
  await arrive(AWAY);
  expect(shown()).toEqual([]);
  await arrive();
  expect(shown()).toEqual(['milk']);
});
