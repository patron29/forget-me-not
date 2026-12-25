import React from 'react';
import { Alert, Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { render, act } from '@testing-library/react-native';
import Purchases from 'react-native-purchases';

// Invented keys in the form RevenueCat uses, read when the file loads.
const NAMES = ['EXPO_PUBLIC_REVENUECAT_IOS_KEY', 'EXPO_PUBLIC_REVENUECAT_ANDROID_KEY'];
const before = NAMES.map((name) => process.env[name]);
process.env[NAMES[0]] = 'appl_invented';
process.env[NAMES[1]] = 'goog_invented';
const { SubscriptionProvider, useSubscription } = require('../src/utils/SubscriptionContext');
NAMES.forEach((name, i) => {
  if (before[i] === undefined) delete process.env[name];
  else process.env[name] = before[i];
});

const customer = (product) => ({
  entitlements: { active: product ? { premium: { productIdentifier: product } } : {} },
});
const MONTHLY = { identifier: 'monthly', product: { identifier: 'premium_monthly' } };

let sub;
const Probe = () => {
  sub = useSubscription();
  return null;
};
const open = async () => {
  const screen = render(
    <SubscriptionProvider>
      <Probe />
    </SubscriptionProvider>
  );
  await act(async () => { await new Promise((resolve) => setTimeout(resolve, 0)); });
  return screen;
};
const cached = async () => JSON.parse(await AsyncStorage.getItem('subscription-status'));

describe('with billing set up', () => {
  const realOS = Platform.OS;
  let alert;
  beforeEach(async () => {
    await AsyncStorage.clear();
    jest.clearAllMocks();
    Purchases.getCustomerInfo.mockReset().mockResolvedValue(customer());
    Purchases.getOfferings.mockReset().mockResolvedValue({ current: null });
    Purchases.purchasePackage.mockReset();
    Purchases.restorePurchases.mockReset();
    alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  });
  afterEach(() => {
    Platform.OS = realOS;
    alert.mockRestore();
  });

  it.each([['ios', 'appl_invented'], ['android', 'goog_invented']])('uses the %s key', async (os, apiKey) => {
    Platform.OS = os;
    await open();
    expect(Purchases.configure).toHaveBeenCalledWith({ apiKey });
    expect(sub).toMatchObject({ isConfigured: true, isLoading: false, isPremium: false });
  });

  it.each([['premium_yearly', 'yearly'], ['premium_monthly', 'monthly']])('recognises %s', async (product, status) => {
    Purchases.getCustomerInfo.mockResolvedValue(customer(product));
    await open();
    expect(sub).toMatchObject({ isPremium: true, subscriptionStatus: status });
    expect(sub.canAddReminder(99)).toBe(true);
    expect(sub.canUseChainMode()).toBe(true);
    expect(sub.canUseMultiLocation()).toBe(true);
    expect(sub.getRemainingReminders(99)).toBe(Infinity);
    expect(await cached()).toEqual({ isPremium: true, status });
  });

  it('takes Premium away when the store says it has ended', async () => {
    await AsyncStorage.setItem('subscription-status', JSON.stringify({ isPremium: true, status: 'yearly' }));
    await open();
    expect(sub).toMatchObject({ isPremium: false, subscriptionStatus: 'free' });
    expect(await cached()).toEqual({ isPremium: false, status: 'free' });
  });

  it('keeps the last known plan while the store cannot be reached', async () => {
    await AsyncStorage.setItem('subscription-status', JSON.stringify({ isPremium: true, status: 'yearly' }));
    Purchases.getCustomerInfo.mockRejectedValue(new Error('offline'));
    Purchases.getOfferings.mockRejectedValue(new Error('offline'));
    await open();
    expect(sub).toMatchObject({ isPremium: true, subscriptionStatus: 'yearly', offerings: null, isLoading: false });
  });

  it('starts as free when the saved plan is damaged', async () => {
    await AsyncStorage.setItem('subscription-status', '{oops');
    Purchases.getCustomerInfo.mockRejectedValue(new Error('offline'));
    await open();
    expect(sub).toMatchObject({ isPremium: false, isLoading: false });
  });

  it('stops loading when the store does not start', async () => {
    Purchases.configure.mockImplementationOnce(() => { throw new Error('no store'); });
    await open();
    expect(sub).toMatchObject({ isPremium: false, isLoading: false });
  });

  it('follows changes the store reports, until it is closed', async () => {
    const screen = await open();
    const [listener] = Purchases.addCustomerInfoUpdateListener.mock.calls[0];
    await act(async () => listener(customer('premium_monthly')));
    expect(sub.isPremium).toBe(true);
    screen.unmount();
    expect(Purchases.removeCustomerInfoUpdateListener).toHaveBeenCalledWith(listener);
  });

  it('keeps Premium on screen when it cannot be saved', async () => {
    Purchases.getCustomerInfo.mockResolvedValue(customer('premium_monthly'));
    const setItem = jest.spyOn(AsyncStorage, 'setItem').mockRejectedValue(new Error('full'));
    await open();
    setItem.mockRestore();
    expect(sub.isPremium).toBe(true);
  });

  it('loads what is for sale, also at a second try', async () => {
    await open();
    expect(sub.offerings).toBeNull();
    Purchases.getOfferings.mockResolvedValue({ current: { availablePackages: [MONTHLY] } });
    let loaded;
    await act(async () => { loaded = await sub.refreshOfferings(); });
    expect(loaded).toBe(true);
    expect(sub.offerings.availablePackages).toEqual([MONTHLY]);
  });

  const run = async (action) => {
    let result;
    await act(async () => { result = await action(); });
    expect(sub.isLoading).toBe(false);
    return result;
  };

  it('switches Premium on after a purchase', async () => {
    await open();
    Purchases.purchasePackage.mockResolvedValue({ customerInfo: customer('premium_monthly') });
    expect(await run(() => sub.purchasePackage(MONTHLY))).toEqual({ success: true });
    expect(Purchases.purchasePackage).toHaveBeenCalledWith(MONTHLY);
    expect(sub.isPremium).toBe(true);
  });

  it('says nothing when the user cancels, and says so when a purchase fails', async () => {
    await open();
    Purchases.purchasePackage.mockRejectedValueOnce({ userCancelled: true });
    expect(await run(() => sub.purchasePackage(MONTHLY))).toEqual({ success: false, cancelled: true });
    expect(alert).not.toHaveBeenCalled();

    Purchases.purchasePackage.mockRejectedValueOnce(new Error('Card declined')).mockRejectedValueOnce({});
    expect(await run(() => sub.purchasePackage(MONTHLY))).toMatchObject({ success: false });
    await run(() => sub.purchasePackage(MONTHLY));
    expect(alert.mock.calls.map((c) => c[1])).toEqual([
      'Card declined',
      'Unable to complete purchase. Please try again.',
    ]);
    expect(sub.isPremium).toBe(false);
  });

  it.each([
    ['finds Premium', () => Purchases.restorePurchases.mockResolvedValue(customer('premium_yearly')), 'Success', true],
    ['finds nothing', () => Purchases.restorePurchases.mockResolvedValue(customer()), 'No Purchases Found', false],
    ['fails', () => Purchases.restorePurchases.mockRejectedValue(new Error('offline')), 'Restore Failed', false],
  ])('restoring %s and says so', async (_name, arrange, title, premium) => {
    arrange();
    await open();
    await run(() => sub.restorePurchases());
    expect(alert.mock.calls[0][0]).toBe(title);
    expect(sub.isPremium).toBe(premium);
  });

  it('cannot be used outside its provider', () => {
    expect(() => render(<Probe />)).toThrow('useSubscription must be used within a SubscriptionProvider');
  });
});
