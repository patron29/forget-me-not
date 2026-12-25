import React from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import * as Location from 'expo-location';
import { renderWithProviders as render, fireEvent, waitFor, act } from '../src/test-utils';
import LocationPicker from '../src/components/LocationPicker';
import * as placesService from '../src/services/placesService';

jest.mock('@react-navigation/native', () => ({ useNavigation: () => ({ navigate: jest.fn() }) }));

const metrics = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } };
const open = (props) =>
  render(
    <SafeAreaProvider initialMetrics={metrics}>
      <LocationPicker visible onClose={jest.fn()} {...props} />
    </SafeAreaProvider>
  );

describe('LocationPicker', () => {
  it('saves where you are even when no address can be found', async () => {
    Location.requestForegroundPermissionsAsync = jest.fn(() => Promise.resolve({ status: 'granted' }));
    Location.getCurrentPositionAsync = jest.fn(() => Promise.resolve({ coords: { latitude: 35.8, longitude: -78.8 } }));
    Location.reverseGeocodeAsync = jest.fn(() => Promise.reject(new Error('Geocoder service is not available')));
    const onLocationSelect = jest.fn();
    const { getByText, findByLabelText } = open({ onLocationSelect });

    fireEvent.press(getByText('Use where I am now'));
    fireEvent.changeText(await findByLabelText('Name for this place'), 'Grocery store');
    fireEvent.press(getByText('Save'));

    expect(onLocationSelect).toHaveBeenCalledWith(
      expect.objectContaining({ name: 'Grocery store', latitude: 35.8, longitude: -78.8 })
    );
  });

  it('offers an earlier place, and leaves the others out once one is chosen', async () => {
    const savedPlaces = [
      { name: 'Gym', address: '2 Main St', latitude: 1, longitude: 2 },
      { name: 'Office', address: '3 Main St', latitude: 3, longitude: 4 },
    ];
    const onLocationSelect = jest.fn();
    const { getByText, queryByText } = open({ onLocationSelect, savedPlaces });

    fireEvent.press(getByText('Gym'));
    await waitFor(() => expect(queryByText('Office')).toBeNull());
    fireEvent.press(getByText('Save'));

    expect(onLocationSelect).toHaveBeenCalledWith(expect.objectContaining({ name: 'Gym', latitude: 1, longitude: 2 }));
  });

  it('does not keep the name of a place that was removed again', () => {
    const savedPlaces = [
      { name: 'Gym', address: '2 Main St', latitude: 1, longitude: 2 },
      { name: 'Office', address: '3 Main St', latitude: 3, longitude: 4 },
    ];
    const onLocationSelect = jest.fn();
    const { getByText, getByLabelText } = open({ onLocationSelect, savedPlaces });

    fireEvent.press(getByText('Gym'));
    fireEvent.press(getByLabelText('Remove Gym'));
    fireEvent.press(getByText('Office'));
    fireEvent.press(getByText('Save'));

    expect(onLocationSelect).toHaveBeenCalledWith(expect.objectContaining({ name: 'Office', latitude: 3 }));
  });

  it('keeps a typed name when the place is changed', () => {
    const savedPlaces = [
      { name: 'Gym', address: '2 Main St', latitude: 1, longitude: 2 },
      { name: 'Office', address: '3 Main St', latitude: 3, longitude: 4 },
    ];
    const onLocationSelect = jest.fn();
    const { getByText, getByLabelText } = open({ onLocationSelect, savedPlaces });

    fireEvent.press(getByText('Gym'));
    fireEvent.changeText(getByLabelText('Name for this place'), 'My spot');
    fireEvent.press(getByLabelText('Remove Gym'));
    fireEvent.press(getByText('Office'));
    fireEvent.press(getByText('Save'));

    expect(onLocationSelect).toHaveBeenCalledWith(expect.objectContaining({ name: 'My spot', latitude: 3 }));
  });

  it('ignores the results of an older search that arrive last', async () => {
    jest.useFakeTimers();
    try {
      const answers = {};
      const search = jest
        .spyOn(placesService, 'autocompleteSearch')
        .mockImplementation((query) => new Promise((resolve) => (answers[query] = resolve)));
      const result = (name) => [{ name, address: '', latitude: 1, longitude: 2, types: [] }];
      const { getByLabelText, queryByText } = open({ onLocationSelect: jest.fn() });
      const field = getByLabelText('Search for a place or address');

      for (const query of ['bak', 'bank']) {
        fireEvent.changeText(field, query);
        act(() => jest.advanceTimersByTime(300));
      }
      expect(search).toHaveBeenCalledTimes(2);
      await act(async () => answers.bank(result('City Bank')));
      await act(async () => answers.bak(result('Old Bakery')));

      expect(queryByText('City Bank')).toBeTruthy();
      expect(queryByText('Old Bakery')).toBeNull();
    } finally {
      jest.useRealTimers();
      jest.restoreAllMocks();
    }
  });
});
