import React from 'react';
import { Alert, Linking, Modal, Platform, Text } from 'react-native';
import * as Speech from 'expo-speech';
import { ExpoSpeechRecognitionModule as recognizer } from 'expo-speech-recognition';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { renderWithProviders as render, fireEvent, act } from '../src/test-utils';
import DialogHost from '../src/components/DialogHost';
import ReminderItem from '../src/components/ReminderItem';
import VoiceInput from '../src/components/VoiceInput';
import { PremiumFeatureRow, UpgradeBanner } from '../src/components/PremiumBadge';
import { Button, EmptyState, ScreenHeader, Segmented } from '../src/components/ui';

let alert;
beforeEach(() => {
  jest.clearAllMocks();
  alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
});
afterEach(() => jest.restoreAllMocks());

describe('VoiceInput', () => {
  const removed = jest.fn();
  let listeners;
  const open = () => {
    listeners = {};
    recognizer.addListener.mockImplementation((name, listener) => {
      listeners[name] = listener;
      return { remove: removed };
    });
    const onVoiceResult = jest.fn();
    const screen = render(<VoiceInput onVoiceResult={onVoiceResult} />);
    return { ...screen, onVoiceResult };
  };
  const send = (name, event) => act(() => listeners[name](event));
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('passes on the words while they are spoken', async () => {
    const { getByLabelText, onVoiceResult } = open();
    await act(async () => fireEvent.press(getByLabelText('Start voice input')));
    expect(recognizer.start).toHaveBeenCalledWith(expect.objectContaining({ interimResults: true, continuous: false }));
    send('start');
    send('result', { results: [{ transcript: 'buy' }] });
    send('result', { results: [] });
    send('result', { results: [{ transcript: 'buy milk' }] });
    expect(onVoiceResult.mock.calls).toEqual([['buy'], ['buy milk']]);
    send('end');
    expect(getByLabelText('Start voice input')).toBeTruthy();
  });

  it('stops when pressed again, also when the phone refuses to stop', () => {
    const { getByLabelText } = open();
    send('start');
    fireEvent.press(getByLabelText('Stop voice input'));
    expect(recognizer.stop).toHaveBeenCalledTimes(1);
    send('start');
    recognizer.stop.mockImplementationOnce(() => { throw new Error('stuck'); });
    fireEvent.press(getByLabelText('Stop voice input'));
    expect(getByLabelText('Start voice input')).toBeTruthy();
  });

  it('mentions a real error, not silence or a stop', () => {
    const { getByLabelText } = open();
    send('start');
    send('error', { error: 'no-speech' });
    send('error', { error: 'aborted' });
    send('error', undefined);
    expect(alert).not.toHaveBeenCalled();
    send('error', { error: 'network' });
    expect(alert.mock.calls[0][1]).toContain('network');
    expect(getByLabelText('Start voice input')).toBeTruthy();
  });

  it('explains what to do when the microphone is refused or does not start', async () => {
    const { getByLabelText } = open();
    recognizer.requestPermissionsAsync.mockResolvedValueOnce({ granted: false });
    await act(async () => fireEvent.press(getByLabelText('Start voice input')));
    expect(alert.mock.calls[0][0]).toBe('Permission required');
    recognizer.start.mockImplementationOnce(() => { throw new Error('busy'); });
    await act(async () => fireEvent.press(getByLabelText('Start voice input')));
    expect(alert.mock.calls[1][1]).toBe('Could not start voice recognition.');
  });

  it('stops listening for words once it is gone', () => {
    open().unmount();
    expect(removed).toHaveBeenCalledTimes(4);
  });
});

describe('ReminderItem actions', () => {
  const reminder = {
    id: '1',
    text: 'Buy milk',
    location: { name: 'Shop', address: '1 Main St', latitude: 35.5, longitude: -78.25 },
    completed: false,
    createdAt: '2026-01-01T00:00:00.000Z',
    completedAt: null,
    triggeredCount: 0,
    lastTriggeredAt: null,
  };
  const open = (extra = {}, props = {}) => {
    const handlers = { onToggle: jest.fn(), onDelete: jest.fn(), onEditText: jest.fn(), onEditPlace: jest.fn() };
    const screen = render(<ReminderItem reminder={{ ...reminder, ...extra }} {...handlers} {...props} />);
    fireEvent.press(screen.getByText('Buy milk'));
    return { ...screen, ...handlers };
  };

  it('ticks off without opening the actions', () => {
    const screen = render(<ReminderItem reminder={reminder} onToggle={jest.fn()} onDelete={jest.fn()} />);
    fireEvent.press(screen.getByLabelText('Done: Buy milk'));
    expect(screen.queryByText('Delete')).toBeNull();
  });

  it('hands over the reminder to edit, and closes', () => {
    const { getByText, queryByText, onEditText, onEditPlace } = open();
    fireEvent.press(getByText('Edit text'));
    expect(onEditText).toHaveBeenCalledWith(reminder);
    expect(queryByText('Edit text')).toBeNull();
    fireEvent.press(getByText('Buy milk'));
    fireEvent.press(getByText('Change place'));
    expect(onEditPlace).toHaveBeenCalledWith(reminder);
  });

  it('reads the reminder aloud', () => {
    fireEvent.press(open().getByText('Read aloud'));
    expect(Speech.speak).toHaveBeenCalledWith('Buy milk at Shop', expect.any(Object));
  });

  it('opens directions, or shows the address when no map app opens', async () => {
    const openURL = jest.spyOn(Linking, 'openURL').mockResolvedValueOnce(true).mockRejectedValue(new Error('no app'));
    const { getByText } = open();
    await act(async () => fireEvent.press(getByText('Directions')));
    expect(openURL.mock.calls[0][0]).toContain('destination=35.5,-78.25');
    expect(alert).not.toHaveBeenCalled();
    await act(async () => fireEvent.press(getByText('Directions')));
    expect(alert).toHaveBeenCalledWith('Could not open maps', '1 Main St');
  });

  it('shows the name when there is no address to show', async () => {
    jest.spyOn(Linking, 'openURL').mockRejectedValue(new Error('no app'));
    const { getByText } = open({ location: { ...reminder.location, address: '' } });
    await act(async () => fireEvent.press(getByText('Directions')));
    expect(alert).toHaveBeenCalledWith('Could not open maps', 'Shop');
  });

  it('offers no directions to a chain', () => {
    expect(open({ location: { name: 'CVS', isChain: true } }).queryByText('Directions')).toBeNull();
  });

  it('counts the other places of the same reminder', () => {
    const locations = [reminder.location, reminder.location, reminder.location];
    expect(open({ location: { ...reminder.location, locations } }).getByText('+2 more')).toBeTruthy();
  });

  it('leaves the place out where the list already names it', () => {
    expect(open({}, { hidePlace: true }).queryByText('Shop')).toBeNull();
  });

  it('shows when it was done in the time of the phone', () => {
    const completedAt = new Date(2026, 2, 8, 15, 5).toISOString();
    const { getByText } = open({ completed: true, completedAt }, { showCompletedDate: true });
    expect(getByText(/Completed Mar 8, 3:05\sPM/)).toBeTruthy();
  });
});

describe('DialogHost in a browser', () => {
  const realOS = Platform.OS;
  beforeEach(() => {
    alert.mockRestore();
    Platform.OS = 'web';
  });
  afterEach(() => { Platform.OS = realOS; });

  it('takes the back button for cancel, also when there is no such button', () => {
    const onCancel = jest.fn();
    const onDelete = jest.fn();
    const screen = render(<DialogHost />);
    act(() => {
      Alert.alert('Delete?', undefined, [
        { text: 'Delete', style: 'destructive', onPress: onDelete },
        { text: 'Cancel', style: 'cancel', onPress: onCancel },
      ]);
      Alert.alert('Saved', 'All good', [{}]);
    });
    act(() => screen.UNSAFE_getByType(Modal).props.onRequestClose());
    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(onDelete).not.toHaveBeenCalled();
    expect(screen.getByText('Saved')).toBeTruthy();
    expect(screen.getByText('OK')).toBeTruthy();
    act(() => screen.UNSAFE_getByType(Modal).props.onRequestClose());
    expect(screen.queryByText('Saved')).toBeNull();
    screen.unmount();
  });
});

describe('shared parts', () => {
  const metrics = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } };

  it('a disabled button does nothing', () => {
    const onPress = jest.fn();
    const { getByRole } = render(<Button label="Save" icon="checkmark" disabled onPress={onPress} />);
    fireEvent.press(getByRole('button'));
    expect(onPress).not.toHaveBeenCalled();
    expect(getByRole('button').props.accessibilityState.disabled).toBe(true);
  });

  it('a choice tells which option is on and reports another', () => {
    const onChange = jest.fn();
    const options = [{ value: 'a', label: 'First' }, { value: 'b', label: 'Second' }];
    const { getAllByRole, getByText } = render(<Segmented label="Pick" options={options} value="a" onChange={onChange} />);
    expect(getAllByRole('radio').map((r) => r.props.accessibilityState.checked)).toEqual([true, false]);
    fireEvent.press(getByText('Second'));
    expect(onChange).toHaveBeenCalledWith('b');
  });

  it('a header shows its subtitle and what stands beside it', () => {
    const { getByText, getByRole } = render(
      <SafeAreaProvider initialMetrics={metrics}>
        <ScreenHeader title="Places" subtitle="Two" right={<Text>Beside</Text>} />
      </SafeAreaProvider>
    );
    expect(getByRole('header').props.children).toBe('Places');
    expect(getByText('Two')).toBeTruthy();
    expect(getByText('Beside')).toBeTruthy();
  });

  it('an empty state needs no text', () => {
    expect(render(<EmptyState />).queryByText(/undefined|null|\w{2,}/)).toBeNull();
  });

  it('the Premium banner and feature rows say what they offer', () => {
    const onPress = jest.fn();
    const { getByText } = render(
      <>
        <UpgradeBanner title="More?" message="No limit" onPress={onPress} />
        <PremiumFeatureRow icon="infinite" title="Unlimited" description="As many as you like" />
      </>
    );
    fireEvent.press(getByText('No limit'));
    expect(onPress).toHaveBeenCalledTimes(1);
    expect(getByText('As many as you like')).toBeTruthy();
  });
});
