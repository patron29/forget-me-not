import React, { useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useSubscription, FREE_TIER_LIMITS, PRODUCT_IDS } from '../utils/SubscriptionContext';
import { useTheme } from '../utils/ThemeContext';
import { PremiumFeatureRow } from '../components/PremiumBadge';
import { Button, column } from '../components/ui';
import type { RootStackScreenProps } from '../navigation';

type PlanType = 'monthly' | 'yearly';

export default function PaywallScreen({ navigation }: RootStackScreenProps<'Paywall'>) {
  const insets = useSafeAreaInsets();
  const { colors, typography } = useTheme();
  const {
    offerings,
    purchasePackage,
    restorePurchases,
    refreshOfferings,
    isConfigured,
    isLoading,
    isPremium,
  } = useSubscription();

  const [selectedPlan, setSelectedPlan] = useState<PlanType>('yearly');

  const monthlyPackage = offerings?.availablePackages?.find(
    (pkg: any) => pkg.product?.identifier === PRODUCT_IDS.MONTHLY
  );
  const yearlyPackage = offerings?.availablePackages?.find(
    (pkg: any) => pkg.product?.identifier === PRODUCT_IDS.YEARLY
  );

  // The store's own prices, or the planned ones while they can't be loaded
  const monthlyPrice = monthlyPackage?.product?.priceString || '$2.99';
  const yearlyPrice = yearlyPackage?.product?.priceString || '$19.99';
  const monthlyAmount = monthlyPackage?.product?.price ?? 2.99;
  const yearlyAmount = yearlyPackage?.product?.price ?? 19.99;
  const saving = Math.round((1 - yearlyAmount / (monthlyAmount * 12)) * 100);

  const plans: { key: PlanType; name: string; price: string; detail: string }[] = [
    {
      key: 'yearly',
      name: 'Yearly',
      price: yearlyPrice,
      detail: saving > 0 ? `Billed once a year, ${saving}% less than monthly` : 'Billed once a year',
    },
    { key: 'monthly', name: 'Monthly', price: monthlyPrice, detail: 'Billed every month' },
  ];

  const handlePurchase = async () => {
    const packageToPurchase = selectedPlan === 'yearly' ? yearlyPackage : monthlyPackage;

    if (!packageToPurchase) {
      if (offerings) {
        // Offerings loaded but nothing matches our product ids — a store
        // configuration problem, so retrying can't help.
        Alert.alert(
          'Purchases Temporarily Unavailable',
          'Subscriptions can’t be purchased right now. Please try again later.'
        );
      } else {
        // Billing is live but offerings didn't load (network hiccup, store
        // outage). Give the user an honest error and a retry, not demo copy.
        Alert.alert(
          'Store Unavailable',
          "We couldn't load subscription options. Please check your connection and try again.",
          [
            { text: 'Cancel', style: 'cancel' },
            { text: 'Retry', onPress: () => { refreshOfferings(); } },
          ]
        );
      }
      return;
    }

    const result = await purchasePackage(packageToPurchase);
    if (result.success) {
      navigation.goBack();
    }
  };

  if (isPremium) {
    return (
      <View className="flex-1 justify-center p-6" style={{ backgroundColor: colors.background }}>
        <View style={[column, { maxWidth: 420, gap: 10 }]}>
          <Text style={[typography.display, { color: colors.text }]}>You have Premium</Text>
          <Text style={[typography.body, { color: colors.textSecondary, marginBottom: 14 }]}>
            Every feature is switched on. Thank you.
          </Text>
          <Button label="Continue" onPress={() => navigation.goBack()} />
        </View>
      </View>
    );
  }

  return (
    <View className="flex-1" style={{ backgroundColor: colors.background }}>
      <ScrollView className="flex-1" contentContainerStyle={{ paddingBottom: 24 }}>
        <View style={{ backgroundColor: colors.premium, paddingTop: insets.top + 12 }}>
          <View className="px-5 pb-7" style={column}>
            <TouchableOpacity
              className="w-11 h-11 items-center justify-center self-end"
              style={{ marginRight: -10 }}
              onPress={() => navigation.goBack()}
              accessibilityRole="button"
              accessibilityLabel="Close"
            >
              <Ionicons name="close" size={28} color={colors.onPremium} />
            </TouchableOpacity>
            <Text accessibilityRole="header" style={[typography.display, { color: colors.onPremium }]}>
              Remember everything, everywhere
            </Text>
            <Text style={{ fontSize: 17, color: colors.onPremium, marginTop: 6 }}>Forget Me Not Premium</Text>
          </View>
        </View>

        <View className="px-5 pt-4" style={column}>
          <PremiumFeatureRow
            icon="infinite"
            title="Unlimited reminders"
            description={`The free app holds ${FREE_TIER_LIMITS.MAX_REMINDERS} at a time.`}
          />
          <PremiumFeatureRow
            icon="business-outline"
            title="Chain mode"
            description="Get reminded at any branch of a shop, not just one."
          />
          <PremiumFeatureRow
            icon="location-outline"
            title="Several places"
            description="Give one reminder more than one address."
          />
          <PremiumFeatureRow icon="mail-outline" title="Priority support" description="Your questions are answered first." />

          <View className="mt-5" style={{ gap: 10 }} accessibilityRole="radiogroup" accessibilityLabel="Plan">
            {plans.map(({ key, name, price, detail }) => {
              const selected = selectedPlan === key;
              return (
                <TouchableOpacity
                  key={key}
                  className="flex-row items-center p-4"
                  style={{
                    gap: 14,
                    borderRadius: 18,
                    borderWidth: 2,
                    backgroundColor: selected ? colors.primaryLight : colors.surface,
                    borderColor: selected ? colors.primary : colors.border,
                  }}
                  onPress={() => setSelectedPlan(key)}
                  activeOpacity={0.8}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: selected }}
                >
                  <Ionicons
                    name={selected ? 'radio-button-on' : 'radio-button-off'}
                    size={24}
                    color={selected ? colors.primary : colors.textMuted}
                  />
                  <View className="flex-1">
                    <Text style={[typography.heading, { color: colors.text }]}>{name}</Text>
                    <Text style={{ fontSize: 14, color: colors.textSecondary }}>{detail}</Text>
                  </View>
                  <Text style={[typography.heading, { color: colors.text }]}>{price}</Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <View className="flex-row flex-wrap justify-between mt-4">
            {[
              { label: 'Restore purchases', onPress: restorePurchases },
              { label: 'Terms', onPress: () => navigation.navigate('Terms') },
              { label: 'Privacy', onPress: () => navigation.navigate('Privacy') },
            ].map(({ label, onPress }) => (
              <TouchableOpacity
                key={label}
                className="justify-center"
                style={{ minHeight: 44 }}
                onPress={onPress}
                disabled={isLoading}
                accessibilityRole="button"
              >
                <Text style={{ fontSize: 15, fontWeight: '600', color: colors.primary }}>{label}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>
      </ScrollView>

      <View
        className="px-5 pt-4"
        style={{
          backgroundColor: colors.surface,
          borderTopWidth: 1,
          borderTopColor: colors.border,
          paddingBottom: insets.bottom + 16,
        }}
      >
        <View style={column}>
          {isLoading ? (
            <ActivityIndicator color={colors.primary} style={{ height: 50 }} />
          ) : isConfigured ? (
            <>
              <Button label="Subscribe" onPress={handlePurchase} />
              <Text style={{ fontSize: 13, textAlign: 'center', color: colors.textSecondary, marginTop: 10 }}>
                Renews automatically. Cancel anytime.
              </Text>
            </>
          ) : (
            <Text style={[typography.body, { textAlign: 'center', color: colors.textSecondary }]}>
              Premium is not on sale yet.
            </Text>
          )}
        </View>
      </View>
    </View>
  );
}
