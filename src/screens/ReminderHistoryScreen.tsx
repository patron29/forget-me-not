import React, { useState } from 'react';
import { View, Text, FlatList, TouchableOpacity, Alert } from 'react-native';
import { useReminders } from '../utils/ReminderContext';
import { useTheme } from '../utils/ThemeContext';
import ReminderItem from '../components/ReminderItem';
import { column, EmptyState, ScreenHeader, Segmented } from '../components/ui';
import type { Reminder } from '../types';

type HistoryFilter = 'all' | 'today' | 'week' | 'month';

const FILTERS: { value: HistoryFilter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'today', label: 'Today' },
  { value: 'week', label: '7 days' },
  { value: 'month', label: '30 days' },
];

const DAYS: Record<HistoryFilter, number> = { all: 0, today: 0, week: 7, month: 30 };

export default function ReminderHistoryScreen() {
  const { reminders, toggleReminder, deleteReminder } = useReminders();
  const { colors } = useTheme();
  const [filter, setFilter] = useState<HistoryFilter>('all');

  const completed = reminders.filter((r: Reminder) => r.completed);

  const now = new Date();
  const since = new Date(now.getFullYear(), now.getMonth(), now.getDate() - DAYS[filter]);
  const shown = completed
    // Old reminders may have no completedAt; they appear under All only.
    .filter((r) => filter === 'all' || (r.completedAt !== null && new Date(r.completedAt) >= since))
    .sort((a, b) => (b.completedAt ?? '').localeCompare(a.completedAt ?? ''));

  const clearAll = () => {
    Alert.alert(
      'Delete all finished reminders?',
      `${completed.length} ${completed.length === 1 ? 'reminder' : 'reminders'} will be gone for good.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete all',
          style: 'destructive',
          onPress: () => completed.forEach((r) => deleteReminder(r.id)),
        },
      ]
    );
  };

  return (
    <View className="flex-1" style={{ backgroundColor: colors.background }}>
      <ScreenHeader
        title="Done"
        right={
          completed.length > 0 ? (
            <TouchableOpacity className="justify-center" style={{ minHeight: 44 }} onPress={clearAll} accessibilityRole="button">
              <Text style={{ fontSize: 16, fontWeight: '600', color: colors.danger }}>Delete all</Text>
            </TouchableOpacity>
          ) : undefined
        }
      />
      {completed.length > 0 && (
        <View className="px-5 pb-4" style={column}>
          <Segmented label="Finished in" options={FILTERS} value={filter} onChange={setFilter} />
        </View>
      )}
      <FlatList
        data={shown}
        renderItem={({ item }) => (
          <ReminderItem
            reminder={item}
            onToggle={() => toggleReminder(item.id)}
            onDelete={() => deleteReminder(item.id)}
            showCompletedDate
          />
        )}
        keyExtractor={(item) => item.id}
        contentContainerStyle={[column, { paddingHorizontal: 20, paddingBottom: 24, flexGrow: 1 }]}
        ListEmptyComponent={
          <EmptyState
            icon="checkmark-done-outline"
            title={completed.length === 0 ? 'Nothing done yet' : 'Nothing in this period'}
            message={
              completed.length === 0
                ? 'Tick off a reminder and it moves here.'
                : 'Choose a longer period to see more.'
            }
          />
        }
      />
    </View>
  );
}
