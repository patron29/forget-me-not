import React from 'react';
import { Alert } from 'react-native';
import { renderWithProviders as render, fireEvent, act } from '../src/test-utils';
import VoiceInput from '../src/components/VoiceInput';

jest.mock('expo-speech-recognition', () => {
  throw new Error('no native module');
});

it('says what is needed where the phone has no speech module, as in Expo Go', async () => {
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  const { getByLabelText } = render(<VoiceInput onVoiceResult={jest.fn()} />);
  await act(async () => fireEvent.press(getByLabelText('Start voice input')));
  expect(alert.mock.calls[0][0]).toBe('Voice input unavailable');
});
