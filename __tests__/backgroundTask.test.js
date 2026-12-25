import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import * as TaskManager from 'expo-task-manager';
import '../src/utils/ReminderContext';

const [, runTask] = TaskManager.defineTask.mock.calls[0];

const shop = { name: 'Shop', latitude: 35.8, longitude: -78.8, radius: 100 };
const reminder = (id) => ({
  id,
  text: id,
  location: shop,
  completed: false,
  createdAt: '2026-12-01T10:00:00.000Z',
  completedAt: null,
  triggeredCount: 0,
  lastTriggeredAt: null,
});
const at = (latitude) => ({ coords: { latitude, longitude: shop.longitude } });
const arrive = (...positions) => runTask({ data: { locations: positions }, error: null });
const notified = () =>
  Notifications.scheduleNotificationAsync.mock.calls.map(([request]) => request.content.data.reminderId);
const saved = async () => JSON.parse(await AsyncStorage.getItem('reminders'));

describe('background location task', () => {
  beforeEach(async () => {
    Notifications.scheduleNotificationAsync.mockReset().mockResolvedValue('notification-id');
    await AsyncStorage.setItem('reminders', JSON.stringify([reminder('milk'), reminder('eggs')]));
  });

  it('goes by the latest of several positions', async () => {
    await arrive(at(35.9), at(35.85), at(shop.latitude));
    expect(notified()).toEqual(['milk', 'eggs']);
  });

  it('does not remind about a place that was already left', async () => {
    await arrive(at(shop.latitude), at(35.9));
    expect(notified()).toEqual([]);
  });

  it('sends the other reminders when one fails, and tries that one again', async () => {
    // Not the ones of the tests above: the app remembers that those fired.
    await AsyncStorage.setItem('reminders', JSON.stringify([reminder('bread'), reminder('jam')]));
    Notifications.scheduleNotificationAsync.mockRejectedValueOnce(new Error('system refused'));
    await arrive(at(shop.latitude));
    expect((await saved()).map((r) => [r.id, r.triggeredCount])).toEqual([
      ['bread', 0],
      ['jam', 1],
    ]);

    await arrive(at(shop.latitude));
    expect(notified()).toEqual(['bread', 'jam', 'bread']);
    expect((await saved()).map((r) => r.triggeredCount)).toEqual([1, 1]);
  });
});
