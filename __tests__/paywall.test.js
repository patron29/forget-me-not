import React from 'react';
import { Alert, Linking, Platform } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { renderWithProviders as render, fireEvent, act } from '../src/test-utils';
import PaywallScreen from '../src/screens/PaywallScreen';
import SettingsScreen from '../src/screens/SettingsScreen';
import ReminderListScreen from '../src/screens/ReminderListScreen';
import { useSubscription } from '../src/utils/SubscriptionContext';

const mockAddReminder = jest.fn();
const mockNavigate = jest.fn();
let mockPicker;
jest.mock('@react-navigation/native', () => ({ useNavigation: () => ({ navigate: mockNavigate }) }));
jest.mock('../src/components/LocationPicker', () => (props) => {
  mockPicker = props;
  return null;
});
jest.mock('../src/utils/ReminderContext', () => ({
  CAN_REMIND_ON_ARRIVAL: true,
  useReminders: () => ({ reminders: [], addReminder: mockAddReminder, locationPermission: 'full', notificationPermission: 'granted' }),
}));
jest.mock('../src/utils/SubscriptionContext', () => ({
  ...jest.requireActual('../src/utils/SubscriptionContext'),
  useSubscription: jest.fn(),
}));

const metrics = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } };
const pack = (id, price, priceString) => ({ product: { identifier: id, price, priceString } });
const YEARLY = pack('premium_yearly', 60, '60,00 €');
const MONTHLY = pack('premium_monthly', 10, '10,00 €');
let sub;
let navigation;
let alert;
const open = (extra, Screen = PaywallScreen) => {
  sub = {
    offerings: { availablePackages: [MONTHLY, YEARLY] },
    purchasePackage: jest.fn(async () => ({ success: true })),
    restorePurchases: jest.fn(),
    refreshOfferings: jest.fn(),
    isConfigured: true,
    isLoading: false,
    isPremium: false,
    subscriptionStatus: 'free',
    ...extra,
  };
  useSubscription.mockReturnValue(sub);
  navigation = { goBack: jest.fn(), navigate: jest.fn() };
  return render(
    <SafeAreaProvider initialMetrics={metrics}>
      <Screen navigation={navigation} />
    </SafeAreaProvider>
  );
};
const press = async (screen, text) => { await act(async () => fireEvent.press(screen.getByText(text))); };

beforeEach(() => {
  jest.clearAllMocks();
  alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
});
afterEach(() => jest.restoreAllMocks());

describe('the paywall', () => {
  it('shows the prices of the store and what a year saves', () => {
    const { getByText } = open();
    expect(getByText('60,00 €')).toBeTruthy();
    expect(getByText('10,00 €')).toBeTruthy();
    expect(getByText('Billed once a year, 50% less than monthly')).toBeTruthy();
  });

  it('promises no saving when a year costs as much', () => {
    const { getByText } = open({ offerings: { availablePackages: [pack('premium_yearly', 120, '120'), MONTHLY] } });
    expect(getByText('Billed once a year')).toBeTruthy();
  });

  it('buys the plan that is chosen, a year unless changed, and closes', async () => {
    const screen = open();
    await press(screen, 'Subscribe');
    await press(screen, 'Monthly');
    await press(screen, 'Subscribe');
    expect(sub.purchasePackage.mock.calls).toEqual([[YEARLY], [MONTHLY]]);
    expect(navigation.goBack).toHaveBeenCalledTimes(2);
  });

  it('stays open when the purchase does not go through', async () => {
    const screen = open({ purchasePackage: jest.fn(async () => ({ success: false, cancelled: true })) });
    await press(screen, 'Subscribe');
    expect(navigation.goBack).not.toHaveBeenCalled();
  });

  it('offers to load the plans again when the store did not answer', async () => {
    const screen = open({ offerings: null });
    await press(screen, 'Subscribe');
    expect(alert.mock.calls[0][0]).toBe('Store Unavailable');
    alert.mock.calls[0][2][1].onPress();
    expect(sub.refreshOfferings).toHaveBeenCalledTimes(1);
    expect(sub.purchasePackage).not.toHaveBeenCalled();
  });

  it('does not offer to try again when the store has no such plan', async () => {
    const screen = open({ offerings: { availablePackages: [] } });
    await press(screen, 'Subscribe');
    expect(alert.mock.calls[0]).toHaveLength(2);
  });

  it('cannot buy or restore twice while it is busy', async () => {
    const screen = open({ isLoading: true });
    expect(screen.queryByText('Subscribe')).toBeNull();
    await press(screen, 'Restore purchases');
    expect(sub.restorePurchases).not.toHaveBeenCalled();
  });

  it('restores, and links to the terms and the privacy policy', async () => {
    const screen = open();
    await press(screen, 'Restore purchases');
    expect(sub.restorePurchases).toHaveBeenCalledTimes(1);
    await press(screen, 'Terms');
    await press(screen, 'Privacy');
    expect(navigation.navigate.mock.calls).toEqual([['Terms'], ['Privacy']]);
  });

  it('sells nothing to someone who has Premium', async () => {
    const screen = open({ isPremium: true });
    expect(screen.queryByText('Subscribe')).toBeNull();
    await press(screen, 'Continue');
    expect(navigation.goBack).toHaveBeenCalledTimes(1);
  });
});

describe('Settings with Premium', () => {
  const realOS = Platform.OS;
  afterEach(() => { Platform.OS = realOS; });

  it.each([['ios', 'yearly', 'Yearly plan', 'apps.apple.com'], ['android', 'monthly', 'Monthly plan', 'play.google.com']])(
    'on %s names the %s plan and opens the store to manage it',
    async (os, subscriptionStatus, label, store) => {
      Platform.OS = os;
      const openURL = jest.spyOn(Linking, 'openURL').mockResolvedValue(true);
      const screen = open({ isPremium: true, subscriptionStatus }, SettingsScreen);
      expect(screen.getByText(label)).toBeTruthy();
      await press(screen, 'Manage subscription');
      expect(openURL.mock.calls[0][0]).toContain(store);
    }
  );
});

describe('a new reminder that is not accepted', () => {
  const choose = async (screen) => {
    fireEvent.changeText(screen.getByLabelText('New reminder'), 'Buy milk');
    await press(screen, 'Choose a place');
    await act(async () => mockPicker.onLocationSelect({ name: 'CVS', isChain: true }));
  };

  it('explains that it needs Premium and keeps the text', async () => {
    mockAddReminder.mockResolvedValue({ error: 'PREMIUM_FEATURE', message: 'Chain mode is a premium feature' });
    const screen = open({}, ReminderListScreen);
    await choose(screen);
    expect(alert.mock.calls[0][1]).toBe('Chain mode is a premium feature');
    alert.mock.calls[0][2][1].onPress();
    expect(mockNavigate).toHaveBeenCalledWith('Paywall');
    expect(screen.getByLabelText('New reminder').props.value).toBe('Buy milk');
  });

  it('says so when saving fails, and keeps the text', async () => {
    mockAddReminder.mockRejectedValue(new Error('full'));
    const screen = open({ isPremium: true }, ReminderListScreen);
    expect(screen.getByText('0 to do')).toBeTruthy();
    await choose(screen);
    expect(alert.mock.calls[0][0]).toBe('Not saved');
    expect(screen.getByLabelText('New reminder').props.value).toBe('Buy milk');
  });
});
