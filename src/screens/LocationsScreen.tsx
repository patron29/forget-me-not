import React from 'react';
import { View, Text, FlatList } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useReminders } from '../utils/ReminderContext';
import { useTheme } from '../utils/ThemeContext';
import ReminderItem from '../components/ReminderItem';
import { column, EmptyState, ScreenHeader } from '../components/ui';
import type { Reminder, LocationData } from '../types';

interface PlaceGroup {
  location: LocationData;
  reminders: Reminder[];
}

// Places with something still to do, by name. Finished reminders are under Done.
const groupByPlace = (reminders: Reminder[]): PlaceGroup[] => {
  const groups = new Map<string, PlaceGroup>();
  reminders
    .filter((r) => !r.completed)
    .forEach((reminder) => {
      const group = groups.get(reminder.location.name);
      if (group) group.reminders.push(reminder);
      else groups.set(reminder.location.name, { location: reminder.location, reminders: [reminder] });
    });
  return [...groups.values()].sort((a, b) => (a.location.name ?? '').localeCompare(b.location.name ?? ''));
};

export default function LocationsScreen() {
  const { reminders, toggleReminder, deleteReminder } = useReminders();
  const { colors, typography } = useTheme();
  const groups = groupByPlace(reminders);

  return (
    <View className="flex-1" style={{ backgroundColor: colors.background }}>
      <ScreenHeader title="Places" />
      <FlatList
        data={groups}
        renderItem={({ item: { location, reminders: here } }) => (
          <View className="mb-6">
            <View className="flex-row items-center mb-3" style={{ gap: 12 }}>
              <View
                className="w-11 h-11 items-center justify-center"
                style={{ backgroundColor: colors.sky, borderRadius: 22 }}
              >
                <Ionicons name={location.isChain ? 'business' : 'location'} size={21} color={colors.onSky} />
              </View>
              <View className="flex-1">
                <Text style={[typography.heading, { color: colors.text }]} accessibilityRole="header">
                  {location.name}
                </Text>
                <Text style={{ fontSize: 14, color: colors.textSecondary }} numberOfLines={1}>
                  {location.address}
                </Text>
              </View>
            </View>
            {here.map((reminder) => (
              <ReminderItem
                key={reminder.id}
                reminder={reminder}
                onToggle={() => toggleReminder(reminder.id)}
                onDelete={() => deleteReminder(reminder.id)}
                hidePlace
              />
            ))}
          </View>
        )}
        keyExtractor={(item) => item.location.name}
        contentContainerStyle={[column, { paddingHorizontal: 20, paddingBottom: 24, flexGrow: 1 }]}
        ListEmptyComponent={
          <EmptyState title="No places yet" message="Every place with a reminder shows up here, with what to do there." />
        }
      />
    </View>
  );
}
