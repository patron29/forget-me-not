import React from 'react';
import { Alert, Text } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { render, act, waitFor } from '@testing-library/react-native';
import * as Location from 'expo-location';
import * as Notifications from 'expo-notifications';
import { ReminderProvider, useReminders } from '../src/utils/ReminderContext';

let context;
const Probe = () => {
  context = useReminders();
  return <Text>{String(context.locationPermission)}</Text>;
};
const home = { name: 'Home', latitude: 1, longitude: 2 };

/** Answers the in-app explanation with the button of that name. */
const answer = (label) =>
  jest.spyOn(Alert, 'alert').mockImplementation((_title, _text, buttons) =>
    buttons.find((b) => b.text === label).onPress()
  );

describe('asking for permissions', () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
    jest.clearAllMocks();
    const ask = { status: 'undetermined' };
    Location.getForegroundPermissionsAsync = jest.fn(() => Promise.resolve(ask));
    Location.getBackgroundPermissionsAsync = jest.fn(() => Promise.resolve(ask));
    Location.hasStartedLocationUpdatesAsync = jest.fn(() => Promise.resolve(false));
    Notifications.getPermissionsAsync = jest.fn(() => Promise.resolve(ask));
  });
  afterEach(() => jest.restoreAllMocks());

  const open = async () => {
    const screen = render(
      <ReminderProvider>
        <Probe />
      </ReminderProvider>
    );
    await waitFor(() => expect(screen.getByText('undetermined')).toBeTruthy());
    return screen;
  };
  const nothingAsked = () => {
    expect(Location.requestForegroundPermissionsAsync).not.toHaveBeenCalled();
    expect(Location.requestBackgroundPermissionsAsync).not.toHaveBeenCalled();
    expect(Notifications.requestPermissionsAsync).not.toHaveBeenCalled();
  };

  it('asks for nothing at launch', async () => {
    const alert = answer('Continue');
    await open();
    nothingAsked();
    expect(alert).not.toHaveBeenCalled();
  });

  it('explains, then asks, when the first reminder is saved', async () => {
    const alert = answer('Continue');
    const screen = await open();
    await act(async () => {
      await context.addReminder('Milk', home);
    });
    expect(alert.mock.calls[0][1]).toMatch(/even when the app is closed or not in use/);
    expect(Location.requestBackgroundPermissionsAsync).toHaveBeenCalledTimes(1);
    expect(Notifications.requestPermissionsAsync).toHaveBeenCalledTimes(1);
    expect(alert.mock.invocationCallOrder[0]).toBeLessThan(
      Location.requestForegroundPermissionsAsync.mock.invocationCallOrder[0]
    );
    await waitFor(() => expect(screen.getByText('full')).toBeTruthy());
    await waitFor(() => expect(Location.startLocationUpdatesAsync).toHaveBeenCalled());
  });

  it('keeps the reminder and asks for nothing more after "Not now"', async () => {
    const alert = answer('Not now');
    await open();
    await act(async () => {
      await context.addReminder('Milk', home);
    });
    await act(async () => {
      await context.addReminder('Eggs', home);
    });
    nothingAsked();
    expect(alert).toHaveBeenCalledTimes(1);
    expect(context.reminders).toHaveLength(2);
  });
});
