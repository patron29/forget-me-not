import React from 'react';
import { View, Text, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../utils/ThemeContext';
import type { IoniconName } from './ui';

// Marks a feature that needs Premium.
export function ProBadge() {
  const { colors } = useTheme();
  return (
    <View className="px-2 py-0.5" style={{ backgroundColor: colors.premium, borderRadius: 8 }}>
      <Text style={{ fontSize: 12, fontWeight: '700', color: colors.onPremium }}>Premium</Text>
    </View>
  );
}

interface PremiumFeatureRowProps {
  icon: IoniconName;
  title: string;
  description: string;
}

export function PremiumFeatureRow({ icon, title, description }: PremiumFeatureRowProps) {
  const { colors } = useTheme();
  return (
    <View className="flex-row py-3" style={{ gap: 14 }}>
      <Ionicons name={icon} size={24} color={colors.primary} style={{ marginTop: 1 }} />
      <View className="flex-1">
        <Text style={{ fontSize: 17, fontWeight: '600', color: colors.text }}>{title}</Text>
        <Text style={{ fontSize: 15, lineHeight: 21, color: colors.textSecondary, marginTop: 1 }}>{description}</Text>
      </View>
    </View>
  );
}

interface UpgradeBannerProps {
  onPress: () => void;
  title: string;
  message: string;
}

export function UpgradeBanner({ onPress, title, message }: UpgradeBannerProps) {
  const { colors } = useTheme();
  return (
    <TouchableOpacity
      className="flex-row items-center p-4"
      style={{ backgroundColor: colors.premium, borderRadius: 18, gap: 12 }}
      onPress={onPress}
      activeOpacity={0.8}
      accessibilityRole="button"
    >
      <View className="flex-1">
        <Text style={{ fontSize: 17, fontWeight: '700', color: colors.onPremium }}>{title}</Text>
        <Text style={{ fontSize: 15, color: colors.onPremium, marginTop: 1 }}>{message}</Text>
      </View>
      <Ionicons name="chevron-forward" size={20} color={colors.onPremium} />
    </TouchableOpacity>
  );
}
