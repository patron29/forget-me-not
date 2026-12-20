import React, { useState } from 'react';
import { View, Text, TouchableOpacity, Alert, Linking } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Speech from 'expo-speech';
import { useTheme } from '../utils/ThemeContext';
import { Card } from './ui';
import type { IoniconName } from './ui';
import type { Reminder } from '../types';
import { directionsUrl } from '../utils/savedPlaces';

interface ReminderItemProps {
  reminder: Reminder;
  /** Toggle the reminder's completed state. */
  onToggle: () => void;
  /** Delete this reminder. */
  onDelete: () => void;
  /** Open the text editor. Omitted where editing isn't allowed. */
  onEditText?: (reminder: Reminder) => void;
  /** Open the place picker. Omitted where editing isn't allowed. */
  onEditPlace?: (reminder: Reminder) => void;
  showCompletedDate?: boolean;
  /** Leave the place out, for lists already grouped by place. */
  hidePlace?: boolean;
}

const formatDate = (dateString: string) =>
  new Date(dateString).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });

export default function ReminderItem({
  reminder,
  onToggle,
  onDelete,
  onEditText,
  onEditPlace,
  showCompletedDate = false,
  hidePlace = false,
}: ReminderItemProps) {
  const { colors } = useTheme();
  const [open, setOpen] = useState(false);

  if (!reminder || !reminder.location) {
    console.error('ReminderItem: a reminder without a place was skipped');
    return null;
  }

  const { completed, location } = reminder;
  const extraPlaces = (location.locations?.length ?? 1) - 1;

  const confirmDelete = () => {
    Alert.alert('Delete this reminder?', 'It can’t be brought back.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: onDelete },
    ]);
  };

  const readAloud = () => {
    Speech.speak(`${reminder.text} at ${location.name}`, { language: 'en-US', rate: 0.9 });
  };

  const openDirections = () => {
    Linking.openURL(directionsUrl(location)).catch(() => {
      Alert.alert('Could not open maps', location.address || location.name);
    });
  };

  const run = (action: () => void) => () => {
    setOpen(false);
    action();
  };

  const actions: { label: string; icon: IoniconName; onPress: () => void; danger?: boolean }[] = [
    ...(onEditText && !completed
      ? [{ label: 'Edit text', icon: 'pencil-outline' as const, onPress: run(() => onEditText(reminder)) }]
      : []),
    ...(onEditPlace && !completed
      ? [{ label: 'Change place', icon: 'location-outline' as const, onPress: run(() => onEditPlace(reminder)) }]
      : []),
    // A chain reminder has no single place to go to.
    ...(!completed && !location.isChain
      ? [{ label: 'Directions', icon: 'navigate-outline' as const, onPress: openDirections }]
      : []),
    { label: 'Read aloud', icon: 'volume-medium-outline', onPress: readAloud },
    { label: 'Delete', icon: 'trash-outline', onPress: confirmDelete, danger: true },
  ];

  return (
    <Card style={{ marginBottom: 10 }}>
      <View className="flex-row">
        <TouchableOpacity
          className="pl-4 pr-3 pt-4 pb-4"
          onPress={onToggle}
          activeOpacity={0.6}
          accessibilityRole="checkbox"
          accessibilityState={{ checked: completed }}
          accessibilityLabel={completed ? `Put back: ${reminder.text}` : `Done: ${reminder.text}`}
        >
          <View
            className="w-7 h-7 items-center justify-center"
            style={{
              borderRadius: 14,
              borderWidth: 2,
              borderColor: completed ? colors.success : colors.textMuted,
              backgroundColor: completed ? colors.success : 'transparent',
            }}
          >
            {completed && <Ionicons name="checkmark" size={18} color={colors.surface} />}
          </View>
        </TouchableOpacity>

        <TouchableOpacity
          className="flex-1 flex-row py-4 pr-4"
          onPress={() => setOpen(!open)}
          activeOpacity={0.6}
          accessibilityRole="button"
          accessibilityState={{ expanded: open }}
          accessibilityHint="Shows what you can do with this reminder"
        >
          <View className="flex-1" style={{ gap: 6 }}>
            <Text
              style={{
                fontSize: 17,
                lineHeight: 24,
                fontWeight: '600',
                color: completed ? colors.textSecondary : colors.text,
                textDecorationLine: completed ? 'line-through' : 'none',
              }}
              numberOfLines={open ? undefined : 2}
            >
              {reminder.text}
            </Text>

            {!hidePlace && (
              <View className="flex-row items-center flex-wrap" style={{ gap: 6 }}>
                <View
                  className="flex-row items-center px-2.5 py-1"
                  style={{ gap: 5, borderRadius: 10, flexShrink: 1, backgroundColor: completed ? colors.surfaceGray : colors.sky }}
                >
                  <Ionicons
                    name={location.isChain ? 'business' : 'location'}
                    size={14}
                    color={completed ? colors.textSecondary : colors.onSky}
                  />
                  <Text
                    style={{ fontSize: 14, fontWeight: '600', flexShrink: 1, color: completed ? colors.textSecondary : colors.onSky }}
                    numberOfLines={1}
                  >
                    {location.name}
                    {location.isChain && ' (Any)'}
                  </Text>
                </View>
                {extraPlaces > 0 && (
                  <Text style={{ fontSize: 14, color: colors.textSecondary }}>+{extraPlaces} more</Text>
                )}
              </View>
            )}

            {!hidePlace && location.address && !location.isChain && (
              <Text style={{ fontSize: 14, color: colors.textSecondary }} numberOfLines={1}>
                {location.address}
              </Text>
            )}

            {reminder.triggeredCount > 0 && !completed && (
              <Text style={{ fontSize: 14, color: colors.textSecondary }}>
                Reminded <Text style={{ fontWeight: '600' }}>{`${reminder.triggeredCount}x`}</Text>
              </Text>
            )}

            {showCompletedDate && reminder.completedAt && (
              <Text style={{ fontSize: 14, color: colors.success }}>Completed {formatDate(reminder.completedAt)}</Text>
            )}
          </View>
          <Ionicons
            name={open ? 'chevron-up' : 'chevron-down'}
            size={18}
            color={colors.textMuted}
            style={{ marginTop: 4, marginLeft: 8 }}
          />
        </TouchableOpacity>
      </View>

      {open && (
        <View className="flex-row flex-wrap" style={{ borderTopWidth: 1, borderTopColor: colors.borderLight }}>
          {actions.map(({ label, icon, onPress, danger }) => (
            <TouchableOpacity
              key={label}
              className="items-center justify-center py-3"
              // Five actions are too many for one row on a small phone.
              style={{ minHeight: 62, gap: 4, flexGrow: 1, flexBasis: actions.length > 4 ? '30%' : 0 }}
              onPress={onPress}
              activeOpacity={0.6}
              accessibilityRole="button"
            >
              <Ionicons name={icon} size={20} color={danger ? colors.danger : colors.primary} />
              <Text style={{ fontSize: 12, fontWeight: '600', textAlign: 'center', color: danger ? colors.danger : colors.text }}>
                {label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      )}
    </Card>
  );
}
