import React from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { renderWithProviders as render, fireEvent, act } from '../src/test-utils';
import ReminderListScreen from '../src/screens/ReminderListScreen';

const PLACES = [
  { id: 'a', name: 'Pharmacy', address: '1 Main St', latitude: 1, longitude: 2 },
  { id: 'b', name: 'Clinic', address: '2 Main St', latitude: 3, longitude: 4 },
];
const mockReminders = {
  reminders: [
    {
      id: '1',
      text: 'Pick up prescription',
      location: { name: 'Old place', address: '9 Side St', latitude: 5, longitude: 6, radius: 100 },
      completed: false,
      createdAt: '2026-01-01T00:00:00.000Z',
      completedAt: null,
      triggeredCount: 0,
      lastTriggeredAt: null,
    },
  ],
  addReminder: jest.fn(),
  toggleReminder: jest.fn(),
  deleteReminder: jest.fn(),
  updateReminder: jest.fn(),
  requestPermissions: jest.fn(),
  locationPermission: 'full',
  notificationPermission: 'granted',
};
jest.mock('../src/utils/ReminderContext', () => ({ CAN_REMIND_ON_ARRIVAL: true, useReminders: () => mockReminders }));
jest.mock('@react-navigation/native', () => ({ useNavigation: () => ({ navigate: jest.fn() }) }));
let mockPicker;
jest.mock('../src/components/LocationPicker', () => (props) => {
  mockPicker = props;
  return null;
});

const metrics = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } };
const renderScreen = () =>
  render(
    <SafeAreaProvider initialMetrics={metrics}>
      <ReminderListScreen />
    </SafeAreaProvider>
  );

describe('ReminderListScreen', () => {
  beforeEach(() => jest.clearAllMocks());

  it('keeps every place, and what was being typed, when a place is changed', async () => {
    const { getByText, getByLabelText } = renderScreen();
    fireEvent.changeText(getByLabelText('New reminder'), 'Half-written');
    fireEvent.press(getByText('Pick up prescription'));
    fireEvent.press(getByText('Change place'));
    expect(mockPicker.visible).toBe(true);

    await act(async () => {
      await mockPicker.onLocationSelect({ ...PLACES[0], locations: PLACES });
    });
    const [id, updates] = mockReminders.updateReminder.mock.calls[0];
    expect(id).toBe('1');
    expect(updates.location.name).toBe('Pharmacy');
    expect(updates.location.locations).toEqual(PLACES);
    expect(updates.text).toBeUndefined();
    expect(mockPicker.visible).toBe(false);
    expect(getByLabelText('New reminder').props.value).toBe('Half-written');
  });

  it('can undo ticking a reminder off', () => {
    const { getByLabelText, getByText, queryByText } = renderScreen();
    fireEvent.press(getByLabelText('Done: Pick up prescription'));
    fireEvent.press(getByText('Undo'));
    expect(mockReminders.toggleReminder.mock.calls).toEqual([['1'], ['1']]);
    expect(queryByText('Undo')).toBeNull();
  });
});
