import React from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  Alert,
  Linking,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSubscription } from '../utils/SubscriptionContext';
import { useTheme } from '../utils/ThemeContext';
import { ProBadge, UpgradeBanner } from '../components/PremiumBadge';
import { Button, Card, column, ScreenHeader, Segmented } from '../components/ui';
import type { IoniconName } from '../components/ui';
import Constants from 'expo-constants';
import type { ReactNode } from 'react';
import type { ThemeMode } from '../types';

// SettingsScreen lives in the bottom-tab navigator under `Main`, but it
// navigates to root-stack routes (Terms/Privacy/Paywall). Those route names
// all exist on the root param list, so the loosely-composed navigation prop is
// fine here; we keep it typed via the root stack props.

// TODO(release): set to the numeric App Store ID once the app is live (App
// Store Connect → App Information). The iOS "Rate the App" row stays hidden
// until then so users are never sent to a dead store page.
const IOS_APP_STORE_ID = '';
const SUPPORT_EMAIL = 'support@forgetmenot.app';

// Linking.openURL rejects when no handler exists (e.g. no mail app
// configured); unhandled, that's a silent dead tap or a dev-mode redbox.
const openExternalLink = (url: string) => {
  Linking.openURL(url).catch(() => {
    Alert.alert('Unable to Open Link', 'No app is available to handle this link.');
  });
};

const THEMES: { value: ThemeMode; label: string }[] = [
  { value: 'system', label: 'System' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
];

function Section({ title, children }: { title: string; children: ReactNode }) {
  const { colors, typography } = useTheme();
  return (
    <View style={{ gap: 10 }}>
      <Text style={[typography.heading, { color: colors.text }]} accessibilityRole="header">
        {title}
      </Text>
      {children}
    </View>
  );
}

interface SettingsRowProps {
  icon: IoniconName;
  title: string;
  onPress: () => void;
  /** The first row of a card has no line above it. */
  first?: boolean;
  disabled?: boolean;
}

function SettingsRow({ icon, title, onPress, first = false, disabled }: SettingsRowProps) {
  const { colors } = useTheme();
  return (
    <TouchableOpacity
      className="flex-row items-center px-4"
      style={{ minHeight: 54, gap: 14, borderTopWidth: first ? 0 : 1, borderTopColor: colors.borderLight }}
      onPress={onPress}
      disabled={disabled}
      activeOpacity={0.6}
      accessibilityRole="button"
    >
      <Ionicons name={icon} size={21} color={colors.textSecondary} />
      <Text className="flex-1 text-base font-medium" style={{ color: colors.text }}>
        {title}
      </Text>
      <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
    </TouchableOpacity>
  );
}

export default function SettingsScreen({ navigation }: { navigation: any }) {
  // TODO: type with navigation param list (tab + parent stack composite)
  const {
    isPremium,
    subscriptionStatus,
    restorePurchases,
    isLoading,
  } = useSubscription();
  const { themeMode, setTheme, colors, typography } = useTheme();

  const appVersion = Constants.expoConfig?.version || '1.0.0';

  const handleManageSubscription = () => {
    // Open platform-specific subscription management
    if (Platform.OS === 'ios') {
      openExternalLink('https://apps.apple.com/account/subscriptions');
    } else {
      openExternalLink('https://play.google.com/store/account/subscriptions');
    }
  };

  const openSupport = () => {
    openExternalLink(`mailto:${SUPPORT_EMAIL}`);
  };

  // Hide the rate row on iOS until a real App Store ID exists, and on the web,
  // which has no store page. The Android Play URL is derived from the package
  // name and works once published.
  const canRateApp =
    Platform.OS === 'android' || (Platform.OS === 'ios' && IOS_APP_STORE_ID.length > 0);

  const handleRateApp = () => {
    if (Platform.OS === 'ios') {
      openExternalLink(`https://apps.apple.com/app/id${IOS_APP_STORE_ID}`);
    } else {
      openExternalLink('https://play.google.com/store/apps/details?id=com.forgetmenot.app');
    }
  };

  return (
    <View className="flex-1" style={{ backgroundColor: colors.background }}>
      <ScrollView contentContainerStyle={{ paddingBottom: 32 }}>
        <ScreenHeader title="Settings" />
        <View className="px-5" style={[column, { gap: 28 }]}>
          {isPremium ? (
            <Card style={{ padding: 18, gap: 14 }}>
              <View className="flex-row items-center" style={{ gap: 10 }}>
                <Text style={[typography.heading, { color: colors.text }]}>
                  {subscriptionStatus === 'yearly' ? 'Yearly plan' : 'Monthly plan'}
                </Text>
                <ProBadge />
              </View>
              <Button label="Manage subscription" tone="quiet" onPress={handleManageSubscription} />
            </Card>
          ) : (
            <UpgradeBanner
              title="See Premium"
              message="Unlimited reminders, chains and several places"
              onPress={() => navigation.navigate('Paywall')}
            />
          )}

          <Section title="Appearance">
            <Segmented label="Appearance" options={THEMES} value={themeMode} onChange={setTheme} />
          </Section>

          <Section title="Help">
            <Card>
              <SettingsRow icon="mail-outline" title="Contact support" onPress={openSupport} first />
              {canRateApp && <SettingsRow icon="star-outline" title="Rate the app" onPress={handleRateApp} />}
              <SettingsRow icon="refresh" title="Restore purchases" onPress={restorePurchases} disabled={isLoading} />
            </Card>
          </Section>

          <Section title="Legal">
            <Card>
              <SettingsRow
                icon="document-text-outline"
                title="Terms of Service"
                onPress={() => navigation.navigate('Terms')}
                first
              />
              <SettingsRow
                icon="shield-checkmark-outline"
                title="Privacy Policy"
                onPress={() => navigation.navigate('Privacy')}
              />
            </Card>
          </Section>

          <Text style={{ fontSize: 14, color: colors.textMuted }}>Version {appVersion}</Text>
        </View>
      </ScrollView>
    </View>
  );
}
