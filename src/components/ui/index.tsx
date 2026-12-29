import React, { ReactNode } from 'react';
import { View, Text, TouchableOpacity, StyleProp, ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../../utils/ThemeContext';

export type IoniconName = keyof typeof Ionicons.glyphMap;

/** Keeps a screen readable on tablets and in a wide browser window. */
export const column: ViewStyle = { width: '100%', maxWidth: 680, alignSelf: 'center' };

interface ScreenHeaderProps {
  title: string;
  subtitle?: string;
  right?: ReactNode;
}

// Large title at the top of a tab, clear of the status bar.
export function ScreenHeader({ title, subtitle, right }: ScreenHeaderProps) {
  const { colors, typography } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <View
      className="flex-row items-center px-5 pb-4"
      style={[column, { paddingTop: insets.top + 16, gap: 12 }]}
    >
      <View className="flex-1">
        <Text accessibilityRole="header" style={[typography.display, { color: colors.text }]}>
          {title}
        </Text>
        {subtitle ? (
          <Text style={[typography.body, { color: colors.textSecondary, marginTop: 2 }]}>{subtitle}</Text>
        ) : null}
      </View>
      {right}
    </View>
  );
}

interface CardProps {
  children?: ReactNode;
  style?: StyleProp<ViewStyle>;
}

// Plain surface that groups rows.
export function Card({ children, style }: CardProps) {
  const { colors } = useTheme();
  return (
    <View
      style={[
        { backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, borderRadius: 18, overflow: 'hidden' },
        style,
      ]}
    >
      {children}
    </View>
  );
}

interface EmptyStateProps {
  title?: string;
  message?: string;
  hint?: string;
  /** Something to do about it, below the text. */
  children?: ReactNode;
}

export function EmptyState({ title, message, hint, children }: EmptyStateProps) {
  const { colors, typography } = useTheme();
  return (
    <View className="flex-1 pt-8 pb-10">
      {title ? (
        <Text accessibilityRole="header" style={{ fontSize: 34, lineHeight: 38, fontWeight: '800', color: colors.text }}>
          {title}
        </Text>
      ) : null}
      {message ? (
        <Text style={[typography.body, { fontSize: 18, color: colors.textSecondary, lineHeight: 26, marginTop: 10, maxWidth: 420 }]}>
          {message}
        </Text>
      ) : null}
      {hint ? <Text style={[typography.caption, { color: colors.textMuted, marginTop: 14 }]}>{hint}</Text> : null}
      {children}
    </View>
  );
}

type ButtonTone = 'primary' | 'quiet' | 'danger';

interface ButtonProps {
  label: string;
  onPress?: () => void;
  icon?: IoniconName;
  disabled?: boolean;
  tone?: ButtonTone;
  style?: StyleProp<ViewStyle>;
}

export function Button({ label, onPress, icon, disabled, tone = 'primary', style }: ButtonProps) {
  const { colors } = useTheme();
  const tones: Record<ButtonTone, { bg: string; fg: string }> = {
    primary: { bg: colors.primary, fg: colors.onPrimary },
    quiet: { bg: colors.surfaceGray, fg: colors.text },
    danger: { bg: colors.danger, fg: colors.onDanger },
  };
  const { bg, fg } = disabled ? { bg: colors.surfaceGray, fg: colors.textMuted } : tones[tone];
  return (
    <TouchableOpacity
      className="flex-row items-center justify-center px-5"
      style={[{ minHeight: 50, borderRadius: 25, backgroundColor: bg, gap: 8 }, style]}
      onPress={onPress}
      disabled={disabled}
      activeOpacity={0.8}
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled }}
    >
      {icon ? <Ionicons name={icon} size={20} color={fg} /> : null}
      <Text className="text-base font-semibold" style={{ color: fg }}>
        {label}
      </Text>
    </TouchableOpacity>
  );
}

interface SegmentedProps<T extends string> {
  label: string;
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}

// One choice out of a few short ones.
export function Segmented<T extends string>({ label, options, value, onChange }: SegmentedProps<T>) {
  const { colors } = useTheme();
  return (
    <View
      className="flex-row"
      style={{ backgroundColor: colors.surfaceGray, borderRadius: 14, padding: 3 }}
      accessibilityRole="radiogroup"
      accessibilityLabel={label}
    >
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <TouchableOpacity
            key={option.value}
            className="flex-1 items-center justify-center"
            style={{ minHeight: 42, borderRadius: 11, backgroundColor: selected ? colors.surface : 'transparent' }}
            onPress={() => onChange(option.value)}
            activeOpacity={0.7}
            accessibilityRole="radio"
            accessibilityState={{ checked: selected }}
          >
            <Text
              style={{ fontSize: 15, fontWeight: selected ? '700' : '500', color: selected ? colors.text : colors.textSecondary }}
            >
              {option.label}
            </Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}
