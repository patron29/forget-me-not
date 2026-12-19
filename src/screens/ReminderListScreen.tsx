import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  FlatList,
  TextInput,
  TouchableOpacity,
  Alert,
  Animated,
  Modal,
  Image,
  KeyboardAvoidingView,
  Keyboard,
  Linking,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useReminders } from '../utils/ReminderContext';
import { useSubscription, FREE_TIER_LIMITS } from '../utils/SubscriptionContext';
import { useTheme } from '../utils/ThemeContext';
import VoiceInput from '../components/VoiceInput';
import ReminderItem from '../components/ReminderItem';
import LocationPicker from '../components/LocationPicker';
import { UpgradeBanner } from '../components/PremiumBadge';
import { StatCard, EmptyState } from '../components/ui';
import type { Reminder, LocationData, ReminderActionError } from '../types';
import type { RootStackParamList } from '../navigation';

export default function ReminderListScreen() {
  const navigation =
    useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { reminders, addReminder, toggleReminder, deleteReminder, updateReminder, locationPermission, requestPermissions, notificationPermission } = useReminders();
  const { colors, isDark } = useTheme();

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
  const [showEditTextModal, setShowEditTextModal] = useState<boolean>(false);
  const [editText, setEditText] = useState<string>('');
  const [editingTextReminder, setEditingTextReminder] = useState<Reminder | null>(null);
  const fadeAnim = useRef<Animated.Value>(new Animated.Value(0)).current;
  const insets = useSafeAreaInsets();
  const [keyboardVisible, setKeyboardVisible] = useState<boolean>(false);

  const activeReminders = reminders.filter((r: Reminder) => !r.completed);
  const completedCount = reminders.filter((r: Reminder) => r.completed).length;
  const remainingReminders = isPremium ? Infinity : Math.max(0, FREE_TIER_LIMITS.MAX_REMINDERS - activeReminders.length);
  const isNearLimit = !isPremium && remainingReminders <= 2;
  const isAtLimit = !isPremium && remainingReminders === 0;

  // One warning at a time, most severe first: reminders silently never firing
  // is the app's worst failure mode, so tell the user exactly what's wrong.
  const canAskForLocation = locationPermission === 'undetermined';
  const permissionWarning =
    canAskForLocation && activeReminders.length > 0
      ? 'Location access isn’t set up yet — reminders can’t work without it.'
      : locationPermission === 'denied'
        ? 'Location access is off — reminders can’t work without it.'
        : locationPermission === 'foreground'
          ? 'Location is set to “While Using” — reminders only fire with “Always” access.'
          : notificationPermission === 'denied'
            ? 'Notifications are off — you won’t see reminders when you arrive.'
            : null;

  const openSystemSettings = () => {
    Linking.openSettings().catch(() => {
      Alert.alert('Unable to open Settings', 'Please open the system Settings app manually.');
    });
  };

  useEffect(() => {
    Animated.timing(fadeAnim, {
      toValue: 1,
      duration: 600,
      useNativeDriver: true,
    }).start();
  }, []);

  // Track keyboard visibility so we can drop the home-indicator bottom inset
  // while it's open — otherwise that inset stacks on top of the keyboard and
  // leaves a large empty gap above it.
  useEffect(() => {
    const showEvt = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvt = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';
    const show = Keyboard.addListener(showEvt, () => setKeyboardVisible(true));
    const hide = Keyboard.addListener(hideEvt, () => setKeyboardVisible(false));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);

  const handleVoiceInput = (text: string) => {
    setInputText(text);
  };

  const handleAddReminder = () => {
    if (!inputText.trim()) {
      Alert.alert('Error', 'Please enter a reminder');
      return;
    }

    // Check if free user is at limit
    if (isAtLimit) {
      Alert.alert(
        'Reminder Limit Reached',
        `Free accounts are limited to ${FREE_TIER_LIMITS.MAX_REMINDERS} active reminders. Complete or delete some reminders, or upgrade to Premium for unlimited!`,
        [
          { text: 'Maybe Later', style: 'cancel' },
          {
            text: 'Upgrade',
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
          text: inputText.trim(),
          location: {
            name: location.name,
            address: location.address || '',
            latitude: location.latitude,
            longitude: location.longitude,
            radius: location.radius || 100,
            isChain: location.isChain || false,
          },
        });
        setEditingReminder(null);
      } else {
        const result: Reminder | ReminderActionError = await addReminder(inputText.trim(), location);

        // Check if the result indicates an error (subscription limits)
        if (result && 'error' in result && result.error) {
          if (result.error === 'UPGRADE_REQUIRED' || result.error === 'PREMIUM_FEATURE') {
            Alert.alert(
              'Premium Feature',
              result.message,
              [
                { text: 'Maybe Later', style: 'cancel' },
                {
                  text: 'Upgrade',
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
      Alert.alert('Error', 'Failed to save reminder');
      console.error(error);
    }
  };

  const handleEditReminder = (reminder: Reminder) => {
    Alert.alert(
      'Edit Reminder',
      'What would you like to edit?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Edit Text',
          onPress: () => {
            setEditingTextReminder(reminder);
            setEditText(reminder.text);
            setShowEditTextModal(true);
          },
        },
        {
          text: 'Edit Location',
          onPress: () => {
            setEditingReminder(reminder);
            setInputText(reminder.text);
            setShowLocationPicker(true);
          },
        },
      ]
    );
  };

  const handleSaveEditText = () => {
    if (editingTextReminder && editText.trim()) {
      updateReminder(editingTextReminder.id, { text: editText.trim() });
    }
    setShowEditTextModal(false);
    setEditingTextReminder(null);
    setEditText('');
  };

  return (
    <View className="flex-1" style={{ backgroundColor: colors.background }}>
      <KeyboardAvoidingView
        className="flex-1"
        style={{ backgroundColor: colors.background }}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        {/* Header with Logo */}
        <Animated.View
          className="px-6 pb-5"
          style={{
            opacity: fadeAnim,
            // Respect the status bar / Dynamic Island so the header doesn't
            // collide with the system clock + notch.
            paddingTop: insets.top + 10,
            backgroundColor: colors.background,
          }}
        >
          <View className="flex-row items-center mb-5">
            <View
              className="rounded-2xl overflow-hidden mr-4"
              style={{
                width: 56,
                height: 56,
                shadowColor: '#000',
                shadowOffset: { width: 0, height: 2 },
                shadowOpacity: 0.1,
                shadowRadius: 8,
                elevation: 4,
              }}
            >
              <Image
                source={require('../../assets/logo.png')}
                style={{ width: 56, height: 56 }}
                resizeMode="cover"
              />
            </View>
            <View className="flex-1">
              <Text className="text-2xl font-bold tracking-tight" style={{ color: colors.text }}>
                Forget Me Not
              </Text>
              <Text className="text-sm font-medium mt-0.5" style={{ color: colors.textMuted }}>
                Location-based reminders
              </Text>
            </View>
          </View>
          <View className="flex-row" style={{ gap: 12 }}>
            <StatCard
              value={isPremium ? activeReminders.length : `${activeReminders.length}/${FREE_TIER_LIMITS.MAX_REMINDERS}`}
              label={isAtLimit ? 'Limit Reached' : 'Active'}
              tone={isAtLimit ? 'danger' : isNearLimit ? 'warning' : 'neutral'}
            />
            <StatCard value={completedCount} label="Completed" tone="primary" />
          </View>

          {/* Upgrade banner for users near limit */}
          {isNearLimit && !isAtLimit && (
            <View className="mt-4">
              <UpgradeBanner
                compact
                message={`${remainingReminders} reminder${remainingReminders === 1 ? '' : 's'} left`}
                onPress={() => navigation.navigate('Paywall')}
              />
            </View>
          )}
        </Animated.View>

        {permissionWarning && (
          <TouchableOpacity
            className="flex-row items-center gap-2 py-4 px-6 mx-6 mb-4 rounded-lg"
            style={{ backgroundColor: colors.warningLight, borderWidth: 1, borderColor: colors.warning }}
            onPress={canAskForLocation ? requestPermissions : openSystemSettings}
            activeOpacity={0.7}
            accessibilityRole="button"
            accessibilityLabel={`${permissionWarning} ${canAskForLocation ? 'Asks for access.' : 'Opens system settings.'}`}
          >
            <Ionicons name="warning-outline" size={20} color={colors.warning} />
            <View className="flex-1">
              <Text className="text-sm font-medium" style={{ color: colors.warning }}>
                {permissionWarning}
              </Text>
              <Text className="text-xs mt-0.5" style={{ color: colors.warning }}>
                {canAskForLocation ? 'Tap to allow' : 'Tap to open Settings'}
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={16} color={colors.warning} />
          </TouchableOpacity>
        )}

        {/* Reminders List */}
        <Animated.View style={{ flex: 1, opacity: fadeAnim }}>
          <FlatList
            data={activeReminders}
            renderItem={({ item }) => (
              <ReminderItem
                reminder={item}
                onToggle={() => toggleReminder(item.id)}
                onDelete={() => deleteReminder(item.id)}
                onEdit={handleEditReminder}
              />
            )}
            keyExtractor={(item) => item.id}
            contentContainerStyle={{ padding: 24, flexGrow: 1 }}
            showsVerticalScrollIndicator={false}
            keyboardDismissMode="on-drag"
            keyboardShouldPersistTaps="handled"
            ListEmptyComponent={
              <EmptyState
                icon="location-outline"
                title="No active reminders"
                message="Get notified at the right place and time"
                hint={'Try: "Buy milk" at your local grocery store'}
              />
            }
          />
        </Animated.View>

        {/* Input Section */}
        <Animated.View
          className="px-6 pt-3"
          style={{
            opacity: fadeAnim,
            // When the keyboard is open the input sits just above it (small
            // pad). When closed, this screen's tab bar sits below, so only a
            // modest bottom pad is needed — the earlier 24 + safe-area inset
            // left a large empty gap above the tab bar.
            paddingBottom: keyboardVisible ? 12 : 16,
            backgroundColor: colors.background,
          }}
        >
          <View className="gap-2">
            <View className="flex-row items-center gap-2">
              <VoiceInput onVoiceResult={handleVoiceInput} />

              <View
                className="flex-1 rounded-lg min-h-[48px] justify-center"
                style={{
                  backgroundColor: colors.surface,
                  borderWidth: 2,
                  borderColor: colors.primary,
                }}
              >
                <TextInput
                  className="px-4 py-3 text-base font-medium max-h-[100px]"
                  style={{ color: colors.text }}
                  placeholder="What do you need to remember?"
                  placeholderTextColor={colors.textMuted}
                  value={inputText}
                  onChangeText={setInputText}
                  onSubmitEditing={handleAddReminder}
                  returnKeyType="done"
                  multiline
                />
              </View>

              <TouchableOpacity
                className="w-12 h-12 rounded-full justify-center items-center"
                style={{ backgroundColor: inputText.trim() ? colors.primary : colors.surfaceGray }}
                onPress={handleAddReminder}
                disabled={!inputText.trim()}
                activeOpacity={0.8}
              >
                <Ionicons
                  name="add"
                  size={24}
                  color={inputText.trim() ? '#FFFFFF' : colors.textMuted}
                />
              </TouchableOpacity>
            </View>

            <View className="flex-row items-center gap-1 px-1">
              <Ionicons name="information-circle-outline" size={16} color={colors.textMuted} />
              <Text className="text-sm font-medium" style={{ color: colors.textMuted }}>
                Tap + to choose a location
              </Text>
            </View>
          </View>
        </Animated.View>

        <LocationPicker
          visible={showLocationPicker}
          onClose={() => {
            setShowLocationPicker(false);
            setEditingReminder(null);
            // Keep inputText so user doesn't lose what they typed
          }}
          onLocationSelect={handleLocationSelect}
        />

        {/* Edit Text Modal */}
        <Modal
          visible={showEditTextModal}
          animationType="fade"
          transparent={true}
          onRequestClose={() => setShowEditTextModal(false)}
        >
          <KeyboardAvoidingView
            className="flex-1 justify-center items-center p-6"
            style={{ backgroundColor: colors.overlay }}
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          >
            <View className="rounded-lg p-6 w-full max-w-[400px]" style={{ backgroundColor: colors.surface }}>
              <Text className="text-xl font-bold mb-4" style={{ color: colors.text }}>Edit Reminder</Text>
              <TextInput
                className="rounded-lg p-4 text-base min-h-[80px]"
                style={{
                  textAlignVertical: 'top',
                  backgroundColor: colors.surfaceGray,
                  color: colors.text,
                  borderWidth: 1,
                  borderColor: colors.border,
                }}
                value={editText}
                onChangeText={setEditText}
                placeholder="Enter reminder text"
                placeholderTextColor={colors.textMuted}
                multiline
                autoFocus
              />
              <View className="flex-row justify-end gap-2 mt-6">
                <TouchableOpacity
                  className="px-6 py-3 rounded-lg"
                  style={{ backgroundColor: colors.surfaceGray }}
                  onPress={() => {
                    setShowEditTextModal(false);
                    setEditingTextReminder(null);
                    setEditText('');
                  }}
                >
                  <Text className="text-base font-semibold" style={{ color: colors.textSecondary }}>Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  className="px-6 py-3 rounded-lg"
                  style={{ backgroundColor: editText.trim() ? colors.primary : colors.border }}
                  onPress={handleSaveEditText}
                  disabled={!editText.trim()}
                >
                  <Text className="text-base font-semibold" style={{ color: editText.trim() ? '#FFFFFF' : colors.textMuted }}>Save</Text>
                </TouchableOpacity>
              </View>
            </View>
          </KeyboardAvoidingView>
        </Modal>
      </KeyboardAvoidingView>
    </View>
  );
}
