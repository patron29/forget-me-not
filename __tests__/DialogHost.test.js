import React from 'react';
import { Alert, Platform } from 'react-native';
import { act } from '@testing-library/react-native';
import { renderWithProviders as render, fireEvent } from '../src/test-utils';
import DialogHost from '../src/components/DialogHost';

describe('DialogHost', () => {
  const realOS = Platform.OS;
  afterEach(() => {
    Platform.OS = realOS;
  });

  it('shows alerts in the browser, one after the other, and runs the button', () => {
    Platform.OS = 'web';
    const onPress = jest.fn();
    const { getByText, queryByText, unmount } = render(<DialogHost />);

    act(() => {
      Alert.alert('First?', 'Really', [{ text: 'Cancel', style: 'cancel' }, { text: 'Yes', onPress }]);
      Alert.alert('Second');
    });
    expect(getByText('First?')).toBeTruthy();
    expect(queryByText('Second')).toBeNull();

    fireEvent.press(getByText('Yes'));
    expect(onPress).toHaveBeenCalledTimes(1);
    expect(getByText('Second')).toBeTruthy();

    fireEvent.press(getByText('OK'));
    expect(queryByText('Second')).toBeNull();
    unmount();
  });

  it('leaves the system dialogs alone on phones', () => {
    const before = Alert.alert;
    render(<DialogHost />);
    expect(Alert.alert).toBe(before);
  });
});
