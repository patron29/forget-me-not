import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import * as TaskManager from 'expo-task-manager';
import { checkChainProximity } from '../src/services/placesService';
import '../src/utils/ReminderContext';

jest.mock('../src/services/placesService', () => ({ checkChainProximity: jest.fn() }));

// The task the phone runs with the app closed, kept before the mocks are cleared.
const [taskName, runTask] = TaskManager.defineTask.mock.calls[0];

const MINUTE = 60 * 1000;
const HERE = { latitude: 35.8, longitude: -78.8 };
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
const chain = (id, extra) => reminder(id, { location: { name: 'CVS', isChain: true, radius: 100 }, ...extra });
const save = (value) => AsyncStorage.setItem('reminders', JSON.stringify(value));
const stored = async () => JSON.parse(await AsyncStorage.getItem('reminders'));
const arrive = (coords = HERE) => runTask({ data: { locations: [{ coords }] }, error: null });
const bodies = () => Notifications.scheduleNotificationAsync.mock.calls.map(([n]) => n.content.body);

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

describe('reminding with the app closed', () => {
  beforeEach(async () => {
    jest.restoreAllMocks();
    await AsyncStorage.clear();
    jest.clearAllMocks();
    checkChainProximity.mockResolvedValue(null);
    Notifications.scheduleNotificationAsync.mockResolvedValue('id');
  });

  it('runs under the name that tracking is started with', () => {
    expect(taskName).toBe('background-location-task');
  });

  it('reminds on arrival and saves when it did', async () => {
    await save([reminder('a'), reminder('b', { location: { name: 'Gym', ...AWAY, radius: 100 } })]);
    const before = Date.now();
    await arrive();
    expect(bodies()).toEqual(['Task a at Shop']);
    expect(Notifications.scheduleNotificationAsync.mock.calls[0][0]).toMatchObject({
      content: { data: { reminderId: 'a' }, sound: true },
      trigger: null,
    });
    const [a, b] = await stored();
    expect(a.triggeredCount).toBe(1);
    expect(Date.parse(a.lastTriggeredAt)).toBeGreaterThanOrEqual(before);
    expect(b).toMatchObject({ triggeredCount: 0, lastTriggeredAt: null });
  });

  it('does not repeat itself with every position within 15 minutes', async () => {
    const start = Date.parse('2026-03-08T06:50:00.000Z');
    jest.useFakeTimers({ now: start, doNotFake: ['nextTick', 'queueMicrotask', 'setImmediate', 'setTimeout'] });
    try {
      await save([reminder('summer time')]);
      // Across the start of summer time in the US at 07:00 UTC
      for (let minutes = 0; minutes < 15; minutes += 0.5) {
        jest.setSystemTime(start + minutes * MINUTE);
        await arrive();
      }
      expect(bodies()).toHaveLength(1);
      jest.setSystemTime(start + 15 * MINUTE);
      await arrive();
      expect(bodies()).toHaveLength(2);
      expect((await stored())[0].triggeredCount).toBe(2);
    } finally {
      jest.useRealTimers();
    }
  });

  it('leaves finished reminders alone', async () => {
    await save([reminder('a', { completed: true })]);
    await arrive();
    expect(bodies()).toEqual([]);
  });

  it('names the one of several places that was reached', async () => {
    const locations = [{ name: 'North', address: '9 Up St', ...AWAY }, { name: 'South', ...HERE }];
    await save([reminder('a', { location: { name: 'Either', ...HERE, radius: 100, locations } })]);
    await arrive(AWAY);
    expect(bodies()).toEqual(['Task a at North (9 Up St)']);
  });

  it('spends no paid lookup on a chain that is not due', async () => {
    await save([chain('waiting', { lastTriggeredAt: new Date().toISOString() }), chain('done', { completed: true })]);
    await arrive();
    expect(checkChainProximity).not.toHaveBeenCalled();
  });

  it('names the branch of a chain', async () => {
    checkChainProximity.mockResolvedValue({ name: 'CVS Pharmacy', address: '5 Oak St', ...HERE });
    await save([chain('a')]);
    await arrive();
    expect(bodies()).toEqual(['Task a at CVS Pharmacy (5 Oak St)']);
  });

  it('still checks the other reminders when a chain lookup fails', async () => {
    checkChainProximity.mockRejectedValue(new Error('offline'));
    await save([chain('a'), reminder('b')]);
    await arrive();
    expect(bodies()).toEqual(['Task b at Shop']);
  });

  it('keeps what the user changed during a slow lookup', async () => {
    checkChainProximity.mockImplementation(async () => {
      await save([chain('pills', { text: 'Edited' }), reminder('new', { location: { name: 'Gym', ...AWAY } })]);
      return { name: 'CVS', ...HERE };
    });
    await save([chain('pills'), reminder('deleted', { location: { name: 'Gym', ...AWAY } })]);
    await arrive();
    const after = await stored();
    expect(after.map((r) => r.id)).toEqual(['pills', 'new']);
    expect(after[0]).toMatchObject({ text: 'Edited', triggeredCount: 1 });
  });

  it('reads reminders of older versions: one place, no radius, no count', async () => {
    await save([
      { id: 'old', text: 'Milk', location: { name: '', ...HERE } },
      null,
      { id: 'no place', text: 'x' },
      { id: 'bad place', text: 'x', location: { name: 'X', latitude: null, longitude: 'east' } },
    ]);
    await arrive();
    expect(bodies()).toEqual(['Milk at ']);
    expect((await stored())[0]).toMatchObject({ id: 'old', triggeredCount: 1 });
  });

  it.each([
    ['an error', { data: null, error: { message: 'denied' } }],
    ['no data', { data: null, error: null }],
    ['no positions', { data: { locations: [] }, error: null }],
  ])('does nothing with %s from the system', async (_name, event) => {
    await save([reminder('a')]);
    await runTask(event);
    expect(bodies()).toEqual([]);
  });

  it('does nothing without saved reminders, or with damaged ones', async () => {
    await arrive();
    await AsyncStorage.setItem('reminders', '{oops');
    await arrive();
    expect(bodies()).toEqual([]);
    expect(await AsyncStorage.getItem('reminders')).toBe('{oops');
  });

  it('does not bring the phone down when storage fails', async () => {
    jest.spyOn(AsyncStorage, 'getItem').mockRejectedValue(new Error('broken'));
    await expect(arrive()).resolves.toBeUndefined();
    expect(console.error).toHaveBeenCalledWith('Background location task error:', expect.any(Error));
  });
});
