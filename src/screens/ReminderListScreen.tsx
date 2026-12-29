import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  FlatList,
  TextInput,
  TouchableOpacity,
  Alert,
  Modal,
  Image,
  KeyboardAvoidingView,
  Linking,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useReminders, CAN_REMIND_ON_ARRIVAL } from '../utils/ReminderContext';
import { useSubscription, FREE_TIER_LIMITS } from '../utils/SubscriptionContext';
import { useTheme } from '../utils/ThemeContext';
import VoiceInput from '../components/VoiceInput';
import ReminderItem from '../components/ReminderItem';
import LocationPicker from '../components/LocationPicker';
import { UpgradeBanner } from '../components/PremiumBadge';
import { Button, column, EmptyState, ScreenHeader } from '../components/ui';
import type { Reminder, LocationData, ReminderActionError } from '../types';
import type { RootStackParamList } from '../navigation';
import { savedPlaces } from '../utils/savedPlaces';

/** First reminders to start from; each one only fills in the text box. */
const STARTERS = ['Buy milk', 'Pick up a prescription', 'Return library books'];

export default function ReminderListScreen() {
  const navigation =
    useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { reminders, addReminder, toggleReminder, deleteReminder, updateReminder, locationPermission, requestPermissions, notificationPermission } = useReminders();
  const { colors, typography } = useTheme();

  // Get subscription status
  let subscriptionContext = null;
  try {
    subscriptionContext = useSubscription();
  } catch (e) {
    // Running outside SubscriptionProvider
  }
  const isPremium = subscriptionContext?.isPremium || false;

  const [inputText, setInputText] = useState<string>('');
  const [showLocationPicker, setShowLocationPicker] = useState<boolean>(false);
  const [editingReminder, setEditingReminder] = useState<Reminder | null>(null);
  const [editText, setEditText] = useState<string>('');
  const [editingTextReminder, setEditingTextReminder] = useState<Reminder | null>(null);
  const [justDone, setJustDone] = useState<Reminder | null>(null);

  const activeReminders = reminders.filter((r: Reminder) => !r.completed);
  const isAtLimit = !isPremium && activeReminders.length >= FREE_TIER_LIMITS.MAX_REMINDERS;

  // One warning at a time, most severe first: reminders silently never firing
  // is the app's worst failure mode, so tell the user exactly what's wrong.
  const canAskForLocation = locationPermission === 'undetermined' && activeReminders.length > 0;
  const permissionWarning =
    canAskForLocation
      ? 'Location access isn’t set up yet. Reminders can’t work without it.'
      : locationPermission === 'denied'
        ? 'Location access is off. Reminders can’t work without it.'
        : locationPermission === 'foreground'
          ? 'Location is set to “While Using”. Reminders only fire with “Always” access.'
          : notificationPermission === 'denied'
            ? 'Notifications are off. You won’t see reminders when you arrive.'
            : null;

  const openSystemSettings = () => {
    Linking.openSettings().catch(() => {
      Alert.alert('Unable to open Settings', 'Please open the system Settings app manually.');
    });
  };

  // The Undo bar goes away by itself.
  useEffect(() => {
    if (!justDone) return;
    const timer = setTimeout(() => setJustDone(null), 6000);
    return () => clearTimeout(timer);
  }, [justDone]);

  const handleVoiceInput = (text: string) => {
    setInputText(text);
  };

  const handleAddReminder = () => {
    if (!inputText.trim()) return;

    // Check if free user is at limit
    if (isAtLimit) {
      Alert.alert(
        'Five is the free limit',
        'Finish or delete a reminder to add another, or see what Premium offers.',
        [
          { text: 'Not now', style: 'cancel' },
          {
            text: 'See Premium',
            onPress: () => navigation.navigate('Paywall'),
          },
        ]
      );
      return;
    }

    setShowLocationPicker(true);
  };

  const handleLocationSelect = async (location: LocationData) => {
    try {
      if (editingReminder) {
        updateReminder(editingReminder.id, {
          location: {
            name: location.name,
            address: location.address || '',
            latitude: location.latitude,
            longitude: location.longitude,
            radius: location.radius || 100,
            isChain: location.isChain || false,
            locations: location.locations,
          },
        });
        setEditingReminder(null);
        setShowLocationPicker(false);
        return;
      } else {
        const result: Reminder | ReminderActionError = await addReminder(inputText.trim(), location);

        // Check if the result indicates an error (subscription limits)
        if (result && 'error' in result && result.error) {
          if (result.error === 'UPGRADE_REQUIRED' || result.error === 'PREMIUM_FEATURE') {
            Alert.alert(
              'This needs Premium',
              result.message,
              [
                { text: 'Not now', style: 'cancel' },
                {
                  text: 'See Premium',
                  onPress: () => navigation.navigate('Paywall'),
                },
              ]
            );
            return;
          }
        }
      }
      setInputText('');
      setShowLocationPicker(false);
    } catch (error) {
      Alert.alert('Not saved', 'The reminder could not be saved. Please try again.');
      console.error(error);
    }
  };

  const handleEditText = (reminder: Reminder) => {
    setEditingTextReminder(reminder);
    setEditText(reminder.text);
  };

  const handleEditPlace = (reminder: Reminder) => {
    setEditingReminder(reminder);
    setShowLocationPicker(true);
  };

  const closeEditText = () => {
    setEditingTextReminder(null);
    setEditText('');
  };

  const handleDone = (reminder: Reminder) => {
    toggleReminder(reminder.id);
    setJustDone(reminder);
  };

  const handleSaveEditText = () => {
    if (editingTextReminder && editText.trim()) {
      updateReminder(editingTextReminder.id, { text: editText.trim() });
    }
    closeEditText();
  };

  const status = isPremium
    ? `${activeReminders.length} to do`
    : isAtLimit
      ? `All ${FREE_TIER_LIMITS.MAX_REMINDERS} free reminders are in use`
      : `${activeReminders.length} of ${FREE_TIER_LIMITS.MAX_REMINDERS} free reminders in use`;

  return (
    <View className="flex-1" style={{ backgroundColor: colors.background }}>
      <KeyboardAvoidingView className="flex-1" behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <FlatList
          data={activeReminders}
          renderItem={({ item }) => (
            <View className="px-5">
              <ReminderItem
                reminder={item}
                onToggle={() => handleDone(item)}
                onDelete={() => deleteReminder(item.id)}
                onEditText={handleEditText}
                onEditPlace={handleEditPlace}
              />
            </View>
          )}
          keyExtractor={(item) => item.id}
          contentContainerStyle={[column, { paddingBottom: 16, flexGrow: 1 }]}
          keyboardDismissMode="on-drag"
          keyboardShouldPersistTaps="handled"
          ListHeaderComponent={
            <>
              <ScreenHeader
                title="Forget Me Not"
                subtitle={status}
                right={
                  <Image
                    source={require('../../assets/logo.png')}
                    style={{ width: 52, height: 52, borderRadius: 14 }}
                    accessibilityIgnoresInvertColors
                  />
                }
              />
              {!CAN_REMIND_ON_ARRIVAL && (
                <View className="p-4 mx-5 mb-4" style={{ backgroundColor: colors.sky, borderRadius: 18 }}>
                  <Text style={{ fontSize: 15, lineHeight: 21, color: colors.onSky }}>
                    In a browser this is a list only, kept on this device. Reminders on arrival need the phone app.
                  </Text>
                </View>
              )}
              {CAN_REMIND_ON_ARRIVAL && permissionWarning && (
                <TouchableOpacity
                  className="flex-row items-center p-4 mx-5 mb-4"
                  style={{ backgroundColor: colors.warning, borderRadius: 18, gap: 12 }}
                  onPress={canAskForLocation ? requestPermissions : openSystemSettings}
                  activeOpacity={0.8}
                  accessibilityRole="button"
                >
                  <Ionicons name="warning" size={22} color={colors.onWarning} />
                  <View className="flex-1">
                    <Text style={{ fontSize: 15, lineHeight: 21, color: colors.onWarning }}>{permissionWarning}</Text>
                    <Text style={{ fontSize: 15, fontWeight: '700', color: colors.onWarning, marginTop: 4 }}>
                      {canAskForLocation ? 'Allow location' : 'Open Settings'}
                    </Text>
                  </View>
                </TouchableOpacity>
              )}
              {isAtLimit && (
                <View className="px-5 pb-4">
                  <UpgradeBanner
                    title="Need more than five?"
                    message="Premium has no limit"
                    onPress={() => navigation.navigate('Paywall')}
                  />
                </View>
              )}
            </>
          }
          ListEmptyComponent={
            <View className="flex-1 px-5">
              <EmptyState
                title="Nothing to remember"
                message={
                  CAN_REMIND_ON_ARRIVAL
                    ? 'Write what you need below, then choose the place. Your phone reminds you when you get there.'
                    : 'Write what you need below, then choose the place.'
                }
                hint="For example: “Buy milk” at the grocery store"
              >
                <View style={{ marginTop: 24, borderTopWidth: 1, borderTopColor: colors.border }}>
                  {STARTERS.map((text) => (
                    <TouchableOpacity
                      key={text}
                      className="flex-row items-center"
                      style={{ minHeight: 56, gap: 12, borderBottomWidth: 1, borderBottomColor: colors.border }}
                      onPress={() => setInputText(text)}
                      accessibilityRole="button"
                      accessibilityLabel={`Start with: ${text}`}
                    >
                      <Ionicons name="add" size={22} color={colors.primary} />
                      <Text className="flex-1" style={{ fontSize: 17, fontWeight: '600', color: colors.text }}>
                        {text}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </EmptyState>
            </View>
          }
        />

        {justDone && (
          <View className="px-5 pb-3" style={column}>
            <View
              className="flex-row items-center pl-4 pr-2"
              style={{ minHeight: 50, borderRadius: 16, backgroundColor: colors.text }}
              accessibilityLiveRegion="polite"
            >
              <Text className="flex-1 text-base" style={{ color: colors.background }} numberOfLines={1}>
                Moved to Done
              </Text>
              <TouchableOpacity
                className="items-center justify-center px-3"
                style={{ minHeight: 44 }}
                onPress={() => {
                  toggleReminder(justDone.id);
                  setJustDone(null);
                }}
                accessibilityRole="button"
              >
                <Text className="text-base font-bold" style={{ color: colors.background, textDecorationLine: 'underline' }}>
                  Undo
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        )}

        <View style={{ backgroundColor: colors.surface, borderTopWidth: 1, borderTopColor: colors.border }}>
          <View className="px-5 py-3" style={[column, { gap: 10 }]}>
            <View className="flex-row items-center" style={{ gap: 10 }}>
              <TextInput
                className="flex-1 px-4 text-base"
                style={{
                  minHeight: 48,
                  maxHeight: 110,
                  paddingTop: 13,
                  paddingBottom: 11,
                  borderRadius: 16,
                  backgroundColor: colors.surfaceGray,
                  color: colors.text,
                }}
                placeholder="Remind me to…"
                accessibilityLabel="New reminder"
                placeholderTextColor={colors.textMuted}
                value={inputText}
                onChangeText={setInputText}
                onSubmitEditing={handleAddReminder}
                returnKeyType="next"
                submitBehavior="submit"
                multiline
                numberOfLines={1}
              />
              <VoiceInput onVoiceResult={handleVoiceInput} />
            </View>
            {inputText.trim() ? <Button label="Choose a place" icon="location" onPress={handleAddReminder} /> : null}
          </View>
        </View>

        <LocationPicker
          visible={showLocationPicker}
          reminderText={editingReminder ? editingReminder.text : inputText.trim()}
          savedPlaces={savedPlaces(reminders)}
          onClose={() => {
            setShowLocationPicker(false);
            setEditingReminder(null);
            // Keep inputText so user doesn't lose what they typed
          }}
          onLocationSelect={handleLocationSelect}
        />

        <Modal visible={editingTextReminder !== null} animationType="fade" transparent onRequestClose={closeEditText}>
          <KeyboardAvoidingView
            className="flex-1 justify-center items-center p-6"
            style={{ backgroundColor: colors.overlay }}
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          >
            <View className="p-6 w-full" style={{ maxWidth: 420, borderRadius: 24, gap: 16, backgroundColor: colors.surface }}>
              <Text style={[typography.title, { color: colors.text }]}>Edit reminder</Text>
              <TextInput
                className="p-4 text-base"
                style={{
                  minHeight: 96,
                  borderRadius: 16,
                  textAlignVertical: 'top',
                  backgroundColor: colors.surfaceGray,
                  color: colors.text,
                }}
                value={editText}
                onChangeText={setEditText}
                accessibilityLabel="Reminder text"
                multiline
                autoFocus
              />
              <View className="flex-row" style={{ gap: 10 }}>
                <Button label="Cancel" tone="quiet" onPress={closeEditText} style={{ flex: 1 }} />
                <Button label="Save" onPress={handleSaveEditText} disabled={!editText.trim()} style={{ flex: 1 }} />
              </View>
            </View>
          </KeyboardAvoidingView>
        </Modal>
      </KeyboardAvoidingView>
    </View>
  );
}
