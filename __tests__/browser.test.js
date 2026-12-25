// The website. Whether this is a browser is decided when the files load, so
// the platform is set before anything of the app is required.
const { Alert, Platform } = require('react-native');
Platform.OS = 'web';
const React = require('react');
const AsyncStorage = require('@react-native-async-storage/async-storage').default;
const Location = require('expo-location');
const Notifications = require('expo-notifications');
const { render, fireEvent, act } = require('@testing-library/react-native');
const App = require('../App').default;
jest.mock('react-native-safe-area-context', () => require('react-native-safe-area-context/jest/mock').default);

const settle = () => act(async () => { await new Promise((resolve) => setTimeout(resolve, 20)); });

describe('in a browser', () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
    Location.getForegroundPermissionsAsync = jest.fn(async () => ({ status: 'denied' }));
    Notifications.getPermissionsAsync = jest.fn(async () => ({ status: 'denied' }));
    Location.hasStartedLocationUpdatesAsync = jest.fn(async () => false);
  });

  it('keeps a list, promises no reminder on arrival and asks for nothing', async () => {
    const screen = render(<App />);
    await settle();
    expect(screen.getByText(/In a browser this is a list only/)).toBeTruthy();
    expect(screen.queryByText('Open Settings')).toBeNull();

    fireEvent.changeText(screen.getByLabelText('New reminder'), 'Buy milk');
    fireEvent.press(screen.getByText('Choose a place'));
    await settle();
    fireEvent.press(screen.getByText('Use where I am now'));
    await settle();
    Location.requestForegroundPermissionsAsync.mockClear();
    fireEvent.press(screen.getByText('Save'));
    await settle();

    expect(JSON.parse(await AsyncStorage.getItem('reminders'))).toMatchObject([{ text: 'Buy milk' }]);
    expect(Location.requestForegroundPermissionsAsync).not.toHaveBeenCalled();
    expect(Location.requestBackgroundPermissionsAsync).not.toHaveBeenCalled();
    expect(Notifications.requestPermissionsAsync).not.toHaveBeenCalled();
    expect(Location.startLocationUpdatesAsync).not.toHaveBeenCalled();
    screen.unmount();
  });

  it('asks its questions inside the page', async () => {
    const screen = render(<App />);
    await settle();
    await act(async () => Alert.alert('Really?', 'It is gone for good.'));
    expect(screen.getByText('It is gone for good.')).toBeTruthy();
    screen.unmount();
  });
});
