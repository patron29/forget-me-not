import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  TextInput,
  Modal,
  ActivityIndicator,
  ScrollView,
  Alert,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import type { TextStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Location from 'expo-location';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { autocompleteSearch, PlacesApiKeyError } from '../services/placesService';
import type { PlaceResult } from '../services/placesService';
import { useSubscription } from '../utils/SubscriptionContext';
import { useTheme } from '../utils/ThemeContext';
import { ProBadge } from './PremiumBadge';
import { Button, column } from './ui';
import type { LocationData } from '../types';
import type { SavedPlace } from '../utils/savedPlaces';

interface LocationPickerProps {
  visible: boolean;
  /** What the place is for, shown under the title. */
  reminderText?: string;
  /** Places of earlier reminders, offered before any search. */
  savedPlaces?: SavedPlace[];
  onClose: () => void;
  onLocationSelect: (location: LocationData) => void;
}

/** How many earlier places are offered at once. */
const SAVED_PLACES_SHOWN = 5;

/** A single location row the user has selected within the picker. */
interface SelectedLocation {
  id: string;
  name: string;
  address: string;
  latitude: number;
  longitude: number;
}

export default function LocationPicker({ visible, reminderText, savedPlaces = [], onClose, onLocationSelect }: LocationPickerProps) {
  const navigation = useNavigation<any>();
  const { colors, typography } = useTheme();
  const insets = useSafeAreaInsets();

  // Get subscription status
  let subscriptionContext: ReturnType<typeof useSubscription> | null = null;
  try {
    subscriptionContext = useSubscription();
  } catch (e) {
    // Running outside SubscriptionProvider
  }
  const isPremium = subscriptionContext?.isPremium || false;

  const [isChainMode, setIsChainMode] = useState<boolean>(false);
  const [locationName, setLocationName] = useState<string>('');
  const [address, setAddress] = useState<string>('');
  const [currentLocation, setCurrentLocation] = useState<Location.LocationObjectCoords | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const FIXED_RADIUS = 100;

  const [locations, setLocations] = useState<SelectedLocation[]>([]);
  const [addressSearchQuery, setAddressSearchQuery] = useState<string>('');
  const [addressSearchResults, setAddressSearchResults] = useState<PlaceResult[]>([]);
  const [searchingAddresses, setSearchingAddresses] = useState<boolean>(false);
  const [searchError, setSearchError] = useState<boolean>(false);
  const [useImperial, setUseImperial] = useState<boolean>(false);

  const isMountedRef = useRef<boolean>(true);
  const searchTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      if (searchTimeoutRef.current) {
        clearTimeout(searchTimeoutRef.current);
      }
    };
  }, []);

  useEffect(() => {
    const detectLocale = async () => {
      try {
        // getLocalizationAsync is available at runtime but missing from this
        // version's type defs; access it via an untyped view of the module.
        const locales = await (Location as unknown as {
          getLocalizationAsync: () => Promise<{ region?: string | null }>;
        }).getLocalizationAsync();
        const imperialCountries = ['US', 'GB', 'LR', 'MM'];
        const isImperial = imperialCountries.includes(locales.region || '');
        setUseImperial(isImperial);
      } catch (error) {
        const browserLocale = navigator?.language || '';
        const isUS = browserLocale.startsWith('en-US');
        setUseImperial(isUS);
      }
    };

    if (visible) {
      detectLocale();
    }
  }, [visible]);

  useEffect(() => {
    if (!visible) {
      setIsChainMode(false);
      setLocationName('');
      setAddress('');
      setCurrentLocation(null);
      setLoading(false);
      setAddressSearchQuery('');
      setAddressSearchResults([]);
      setLocations([]);
    }
  }, [visible]);

  useEffect(() => {
    if (searchTimeoutRef.current) {
      clearTimeout(searchTimeoutRef.current);
      searchTimeoutRef.current = null;
    }

    // Set once the query has changed: an answer that arrives later is for an
    // older search and must not replace the present results.
    let outdated = false;

    if (addressSearchQuery.length >= 3) {
      setSearchingAddresses(true);
      setSearchError(false);

      searchTimeoutRef.current = setTimeout(async () => {
        try {
          const results = await autocompleteSearch(addressSearchQuery, currentLocation);

          if (isMountedRef.current && !outdated) {
            setAddressSearchResults(results || []);
            setSearchingAddresses(false);
          }
        } catch (error) {
          console.error('[LocationPicker] Error searching addresses:', error);
          if (isMountedRef.current && !outdated) {
            setAddressSearchResults([]);
            setSearchingAddresses(false);
            // A PlacesApiKeyError means search is misconfigured (e.g. expired
            // key), not "no matches" — flag it so we show a clear message.
            setSearchError(error instanceof PlacesApiKeyError);
          }
        }
      }, 300);
    } else {
      setAddressSearchResults([]);
      setSearchingAddresses(false);
      setSearchError(false);
    }

    return () => {
      outdated = true;
      if (searchTimeoutRef.current) {
        clearTimeout(searchTimeoutRef.current);
        searchTimeoutRef.current = null;
      }
    };
  }, [addressSearchQuery, currentLocation]);

  const handleSelectAddress = (place: Pick<PlaceResult, 'name' | 'address' | 'latitude' | 'longitude'>) => {
    if (isChainMode) {
      const businessName = place.name.split(' - ')[0].split(' (')[0].trim();
      setLocationName(businessName);
      setAddressSearchQuery('');
      setAddressSearchResults([]);
      return;
    }

    // Check if free user is trying to add multiple locations
    if (!isPremium && locations.length >= 1) {
      Alert.alert(
        'One place per reminder',
        'Remove the place you chose to pick another, or see Premium for several places.',
        [
          { text: 'Not now', style: 'cancel' },
          {
            text: 'See Premium',
            onPress: () => {
              handleClose();
              setTimeout(() => {
                navigation.navigate('Paywall');
              }, 300);
            },
          },
        ]
      );
      return;
    }

    const newLocation: SelectedLocation = {
      id: `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
      name: place.name,
      address: place.address,
      // autocompleteSearch only returns places with resolved coordinates.
      latitude: place.latitude as number,
      longitude: place.longitude as number,
    };

    const exists = locations.some(
      loc => loc.latitude === place.latitude && loc.longitude === place.longitude
    );

    if (!exists) {
      setLocations(prev => [...prev, newLocation]);
    }

    setAddressSearchQuery('');
    setAddressSearchResults([]);

    if (!locationName && locations.length === 0) {
      setLocationName(place.name);
    }
  };

  const handleRemoveLocation = (locationId: string) => {
    const removed = locations.find(loc => loc.id === locationId);
    const rest = locations.filter(loc => loc.id !== locationId);
    setLocations(rest);
    // A name taken from this place goes with it; one the user typed stays.
    if (removed && locationName === removed.name) {
      setLocationName(rest[0]?.name ?? '');
    }
  };

  const locationCancelledRef = useRef<boolean>(false);

  const handleCancelLocation = () => {
    locationCancelledRef.current = true;
  };

  const getCurrentLocation = async () => {
    // Check if free user is trying to add multiple locations
    if (!isPremium && locations.length >= 1) {
      Alert.alert(
        'One place per reminder',
        'Remove the place you chose to pick another, or see Premium for several places.',
        [
          { text: 'Not now', style: 'cancel' },
          {
            text: 'See Premium',
            onPress: () => {
              handleClose();
              setTimeout(() => {
                navigation.navigate('Paywall');
              }, 300);
            },
          },
        ]
      );
      return;
    }

    try {
      setLoading(true);
      locationCancelledRef.current = false;

      const { status } = await Location.requestForegroundPermissionsAsync();

      if (locationCancelledRef.current || !isMountedRef.current) {
        if (isMountedRef.current) setLoading(false);
        return;
      }

      if (status !== 'granted') {
        Alert.alert(
          'Permission Required',
          'Location permission is needed to use your current location.'
        );
        if (isMountedRef.current) setLoading(false);
        return;
      }

      const location = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });

      if (locationCancelledRef.current || !isMountedRef.current) {
        if (isMountedRef.current) setLoading(false);
        return;
      }

      setCurrentLocation(location.coords);

      if (!isChainMode) {
        // Browsers cannot turn coordinates into an address, and a phone needs a
        // connection for it. The coordinates are all a reminder needs.
        const reverseGeocode = await Location.reverseGeocodeAsync({
          latitude: location.coords.latitude,
          longitude: location.coords.longitude,
        }).catch(() => []);

        if (locationCancelledRef.current || !isMountedRef.current) {
          if (isMountedRef.current) setLoading(false);
          return;
        }

        const place = reverseGeocode[0];
        const name = place?.name || 'Where I was';
        const addressText = [place?.name, place?.street, place?.city, place?.region].filter(Boolean).join(', ');

        const newLocation: SelectedLocation = {
          id: `${Date.now()}-${Math.random().toString(36).substring(2, 11)}`,
          name,
          address: addressText,
          latitude: location.coords.latitude,
          longitude: location.coords.longitude,
        };

        const exists = locations.some(
          loc => Math.abs(loc.latitude - location.coords.latitude) < 0.0001 &&
                 Math.abs(loc.longitude - location.coords.longitude) < 0.0001
        );

        if (!exists) {
          setLocations(prev => [...prev, newLocation]);
        }

        setAddress(addressText);

        if (!locationName) {
          setLocationName(name);
        }
      }

      if (!locationCancelledRef.current && isMountedRef.current) {
        setLoading(false);
      }
    } catch (error) {
      console.error('Error getting current location:', error);
      if (!isMountedRef.current) return;
      setLoading(false);
      if (!locationCancelledRef.current) {
        Alert.alert('Error', 'Could not get your current location');
      }
    }
  };

  const handleSave = () => {
    if (isDisabled) return;

    if (isChainMode) {
      // Chain mode has no fixed coordinates — it triggers at ANY location of
      // the business, so latitude/longitude are intentionally omitted.
      onLocationSelect({
        name: locationName.trim(),
        address: 'Any location',
        isChain: true,
        radius: FIXED_RADIUS,
      } as LocationData);
    } else {
      onLocationSelect({
        name: locationName.trim(),
        isChain: false,
        radius: FIXED_RADIUS,
        address: locations[0].address,
        latitude: locations[0].latitude,
        longitude: locations[0].longitude,
        // Each selected location carries an extra `id` used by the UI list.
        locations: locations.map(loc => ({
          id: loc.id,
          name: loc.name,
          address: loc.address,
          latitude: loc.latitude,
          longitude: loc.longitude,
        })) as unknown as LocationData[],
      });
    }

    handleClose();
  };

  const handleClose = () => {
    setIsChainMode(false);
    setLocationName('');
    setAddress('');
    setCurrentLocation(null);
    setAddressSearchQuery('');
    setAddressSearchResults([]);
    onClose();
  };

  const isDisabled = !locationName.trim() || (!isChainMode && locations.length === 0);

  const handleChainToggle = () => {
    if (!isPremium) {
      onClose();
      setTimeout(() => navigation.navigate('Paywall'), 300);
      return;
    }
    // The name of a business does not belong to a single place, nor the reverse.
    setLocationName(isChainMode ? locations[0]?.name ?? '' : '');
    setAddressSearchQuery('');
    setAddressSearchResults([]);
    setIsChainMode(!isChainMode);
  };

  // outlineColor is the focus ring in a browser; phones ignore it.
  const fieldStyle = {
    minHeight: 50,
    paddingHorizontal: 16,
    fontSize: 16,
    borderRadius: 16,
    backgroundColor: colors.surfaceGray,
    color: colors.text,
    outlineColor: colors.primary,
  } as unknown as TextStyle;

  const labelStyle: TextStyle = { fontSize: 16, fontWeight: '600', color: colors.text, marginBottom: 8 };

  // The place or business that was picked, with a button to take it out again
  const picked = (key: string, title: string, detail: string, onRemove: () => void) => (
    <View
      key={key}
      className="flex-row items-center pl-4 py-2 mb-2"
      style={{ gap: 12, borderRadius: 16, backgroundColor: colors.sky }}
    >
      <Ionicons name={isChainMode ? 'business' : 'location'} size={22} color={colors.onSky} />
      <View className="flex-1">
        <Text style={{ fontSize: 16, fontWeight: '600', color: colors.onSky }} numberOfLines={1}>{title}</Text>
        {detail ? <Text style={{ fontSize: 14, color: colors.onSky }} numberOfLines={1}>{detail}</Text> : null}
      </View>
      <TouchableOpacity
        className="w-11 h-11 items-center justify-center"
        onPress={onRemove}
        accessibilityRole="button"
        accessibilityLabel={`Remove ${title}`}
      >
        <Ionicons name="close" size={22} color={colors.onSky} />
      </TouchableOpacity>
    </View>
  );

  // A place to choose, from the search or from earlier reminders
  const placeRow = (place: SavedPlace | PlaceResult, index: number, icon: 'location-outline' | 'time-outline') => (
    <TouchableOpacity
      key={index}
      className="flex-row items-center py-3"
      style={{ minHeight: 60, gap: 14, borderBottomWidth: 1, borderBottomColor: colors.borderLight }}
      onPress={() => handleSelectAddress(place)}
      activeOpacity={0.6}
      accessibilityRole="button"
    >
      <Ionicons name={icon} size={22} color={colors.primary} />
      <View className="flex-1">
        <Text style={{ fontSize: 16, fontWeight: '600', color: colors.text }}>{place.name}</Text>
        {place.address ? (
          <Text style={{ fontSize: 14, color: colors.textSecondary }} numberOfLines={1}>{place.address}</Text>
        ) : null}
      </View>
    </TouchableOpacity>
  );

  const hasSearch = addressSearchQuery.length >= 3;

  // Typing narrows the earlier places down, so they work without a search.
  const typed = addressSearchQuery.trim().toLowerCase();
  const offeredPlaces =
    isChainMode || (!isPremium && locations.length > 0)
      ? []
      : savedPlaces
          .filter((p) => !locations.some((l) => l.latitude === p.latitude && l.longitude === p.longitude))
          .filter((p) => `${p.name} ${p.address}`.toLowerCase().includes(typed))
          .slice(0, SAVED_PLACES_SHOWN);

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={handleClose}>
      <KeyboardAvoidingView
        className="flex-1 justify-end"
        style={{ backgroundColor: colors.overlay }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View
          className="pt-5 max-h-[92%]"
          style={[column, { backgroundColor: colors.surface, borderTopLeftRadius: 28, borderTopRightRadius: 28 }]}
        >
          <View className="flex-row items-start pl-5 pr-3 pb-4">
            <View className="flex-1">
              <Text accessibilityRole="header" style={[typography.title, { color: colors.text }]}>Where?</Text>
              {reminderText ? (
                <Text style={{ fontSize: 16, color: colors.textSecondary, marginTop: 2 }} numberOfLines={1}>
                  {reminderText}
                </Text>
              ) : null}
            </View>
            <TouchableOpacity
              className="w-11 h-11 items-center justify-center"
              onPress={handleClose}
              accessibilityRole="button"
              accessibilityLabel="Close"
            >
              <Ionicons name="close" size={26} color={colors.text} />
            </TouchableOpacity>
          </View>

          <ScrollView
            style={{ flexShrink: 1 }}
            contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 8 }}
            keyboardDismissMode="on-drag"
            keyboardShouldPersistTaps="handled"
          >
            {isChainMode
              ? locationName !== '' &&
                picked('chain', locationName, 'Any branch', () => {
                  setLocationName('');
                  setAddressSearchQuery('');
                })
              : locations.map((loc) => picked(loc.id, loc.name, loc.address, () => handleRemoveLocation(loc.id)))}

            <TextInput
              style={fieldStyle}
              placeholder={isChainMode ? 'Search for a business' : 'Search for a place or address'}
              accessibilityLabel={isChainMode ? 'Search for a business' : 'Search for a place or address'}
              placeholderTextColor={colors.textMuted}
              value={addressSearchQuery}
              onChangeText={setAddressSearchQuery}
              returnKeyType="search"
              autoCorrect={false}
            />

            {searchingAddresses ? (
              <View className="flex-row items-center py-4" style={{ gap: 10 }}>
                <ActivityIndicator size="small" color={colors.primary} />
                <Text style={{ fontSize: 15, color: colors.textSecondary }}>Searching…</Text>
              </View>
            ) : searchError ? (
              <Text style={{ fontSize: 15, lineHeight: 21, color: colors.danger, paddingVertical: 14 }}>
                Place search isn’t working right now. Please try again later.
              </Text>
            ) : hasSearch && addressSearchResults.length === 0 ? (
              <Text style={{ fontSize: 15, color: colors.textSecondary, paddingVertical: 14 }}>
                Nothing found. Try another name or a street.
              </Text>
            ) : null}

            {addressSearchResults.map((place, index) => placeRow(place, index, 'location-outline'))}

            {!isChainMode && !addressSearchQuery && (
              <TouchableOpacity
                className="flex-row items-center"
                style={{ minHeight: 54, gap: 12 }}
                onPress={loading ? handleCancelLocation : getCurrentLocation}
                activeOpacity={0.6}
                accessibilityRole="button"
              >
                {loading ? (
                  <ActivityIndicator size="small" color={colors.primary} />
                ) : (
                  <Ionicons name="navigate" size={20} color={colors.primary} />
                )}
                <Text style={{ fontSize: 16, fontWeight: '600', color: colors.primary }}>
                  {loading ? 'Finding you… Cancel' : 'Use where I am now'}
                </Text>
              </TouchableOpacity>
            )}

            {offeredPlaces.length > 0 && (
              <View className="mt-2 mb-3">
                <Text style={[labelStyle, { marginBottom: 0 }]}>Places you used before</Text>
                {offeredPlaces.map((place, index) => placeRow(place, index, 'time-outline'))}
              </View>
            )}

            {!isChainMode && locations.length > 0 && !addressSearchQuery && (
              <View className="mt-2 mb-3">
                <Text style={labelStyle}>Name it</Text>
                <TextInput
                  style={fieldStyle}
                  placeholder="For example: Grocery store"
                  accessibilityLabel="Name for this place"
                  placeholderTextColor={colors.textMuted}
                  value={locationName}
                  onChangeText={setLocationName}
                />
                {isPremium && (
                  <Text style={{ fontSize: 14, lineHeight: 20, color: colors.textSecondary, marginTop: 8 }}>
                    Search again to add more places. You are reminded at whichever one you reach first.
                  </Text>
                )}
              </View>
            )}

            {!addressSearchQuery && (
              <TouchableOpacity
                className="flex-row items-center py-3"
                style={{ gap: 14, borderTopWidth: 1, borderTopColor: colors.borderLight }}
                onPress={handleChainToggle}
                activeOpacity={0.6}
                accessibilityRole="switch"
                accessibilityState={{ checked: isChainMode }}
                accessibilityLabel={isPremium ? 'Chain mode' : 'Chain mode, needs Premium'}
              >
                <View className="flex-1">
                  <View className="flex-row items-center" style={{ gap: 8 }}>
                    <Text style={{ fontSize: 16, fontWeight: '600', color: colors.text }}>Chain mode</Text>
                    {!isPremium && <ProBadge />}
                  </View>
                  <Text style={{ fontSize: 14, color: colors.textSecondary, marginTop: 2 }}>
                    Remind me at any branch of a business
                  </Text>
                </View>
                <View
                  style={{
                    width: 50,
                    height: 30,
                    borderRadius: 15,
                    padding: 3,
                    alignItems: isChainMode ? 'flex-end' : 'flex-start',
                    backgroundColor: isChainMode ? colors.primary : colors.textMuted,
                    opacity: isPremium ? 1 : 0.5,
                  }}
                >
                  <View style={{ width: 24, height: 24, borderRadius: 12, backgroundColor: colors.surface }} />
                </View>
              </TouchableOpacity>
            )}
          </ScrollView>

          <View className="px-5 pt-3" style={{ paddingBottom: insets.bottom + 16 }}>
            <Button
              label={locations.length > 1 ? `Save ${locations.length} places` : 'Save'}
              onPress={handleSave}
              disabled={isDisabled}
            />
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
