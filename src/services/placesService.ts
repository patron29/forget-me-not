/**
 * Google Places API Service
 * Finds nearby locations matching a business name
 */

import { Platform } from 'react-native';
import type { LocationData } from '../types';

// API key loaded from environment variable for security.
// NOTE: EXPO_PUBLIC_ vars are embedded in the client bundle and are readable
// by anyone who inspects the app. This key MUST be restricted in the Google
// Cloud console (by app bundle id / SHA and to the Places API only) — the
// app code cannot keep it secret.
//
// The website needs its own key, restricted by web address: the app key only
// accepts the app's own identifiers, which a browser cannot send. Production
// builds drop the branch for other platforms, so the app key is not published
// with the website.
const GOOGLE_PLACES_API_KEY =
  Platform.OS === 'web'
    ? process.env.EXPO_PUBLIC_GOOGLE_PLACES_WEB_API_KEY || ''
    : process.env.EXPO_PUBLIC_GOOGLE_PLACES_API_KEY || '';

// Must match ios.bundleIdentifier / android.package in app.json. Google uses
// these headers to enforce application restrictions on the API key; without
// them an app-restricted key rejects every request.
const APP_BUNDLE_ID = 'com.forgetmenot.app';
// Android app restriction additionally requires the signing certificate's
// SHA-1 (find it in the Play Console under App integrity after the first
// upload, or via `eas credentials`). Optional until then.
const ANDROID_CERT_SHA1 = process.env.EXPO_PUBLIC_ANDROID_CERT_SHA1 || '';

const appIdentificationHeaders: Record<string, string> =
  Platform.OS === 'ios'
    ? { 'X-Ios-Bundle-Identifier': APP_BUNDLE_ID }
    : Platform.OS === 'android'
      ? {
          'X-Android-Package': APP_BUNDLE_ID,
          ...(ANDROID_CERT_SHA1 ? { 'X-Android-Cert': ANDROID_CERT_SHA1 } : {}),
        }
      : {};

const placesApiHeaders = (fieldMask?: string): Record<string, string> => ({
  'Content-Type': 'application/json',
  'X-Goog-Api-Key': GOOGLE_PLACES_API_KEY,
  ...(fieldMask ? { 'X-Goog-FieldMask': fieldMask } : {}),
  ...appIdentificationHeaders,
});

// A hung request would otherwise spin the search UI forever and could stall
// the background location task for its whole execution budget.
const FETCH_TIMEOUT_MS = 10000;

async function fetchWithTimeout(
  url: string,
  init: RequestInit = {},
  timeoutMs: number = FETCH_TIMEOUT_MS
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

// Dev-only logger. Avoids shipping user search queries / precise coordinates /
// raw API responses to production device logs and crash aggregators.
const debugLog = (...args: unknown[]) => {
  if (__DEV__) console.log(...args);
};

/**
 * Thrown when the Places API rejects the request for a key/config reason
 * (expired/invalid/unrestricted key, API not enabled). Lets the UI tell the
 * user "search unavailable" rather than silently showing no results.
 */
export class PlacesApiKeyError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'PlacesApiKeyError';
  }
}

// New Places API (v1) endpoints
const AUTOCOMPLETE_API_URL = 'https://places.googleapis.com/v1/places:autocomplete';
const PLACE_DETAILS_URL = 'https://places.googleapis.com/v1/places';
const TEXT_SEARCH_URL = 'https://places.googleapis.com/v1/places:searchText';

/**
 * A single popular chain entry (name + broad category label).
 */
export interface PopularChain {
  name: string;
  category: string;
}

/**
 * Map of category group name -> list of popular chains in that group.
 */
export type PopularChainsMap = Record<string, PopularChain[]>;

/**
 * A business suggestion derived from the autocomplete endpoint.
 */
export interface BusinessSuggestion {
  name: string;
  fullDescription: string;
  placeId?: string;
  category: string;
}

/**
 * A search result returned by {@link searchBusinessChains}. It is either a
 * bundled popular chain (tagged with the category group it was found under)
 * or a result coming from the Google Places API.
 */
export type ChainSearchResult =
  | (PopularChain & { categoryGroup: string; source?: 'popular' })
  | (BusinessSuggestion & { source: 'api' });

/**
 * A place returned by the legacy nearby-search endpoint, narrowed to the
 * fields this app uses.
 */
export interface NearbyPlaceResult {
  name: string;
  address?: string;
  latitude: number;
  longitude: number;
  placeId?: string;
}

/**
 * A nearby place plus the computed distance (metres) from the query point.
 */
export interface NearbyPlaceWithDistance extends NearbyPlaceResult {
  distance: number;
}

/**
 * A fully-resolved place result (autocomplete suggestion + resolved coords).
 */
export interface PlaceResult {
  placeId?: string;
  name: string;
  address: string;
  latitude: number | null;
  longitude: number | null;
  types: string[];
}

/**
 * Details for a single place (coordinates + formatted address).
 */
export interface PlaceDetails {
  latitude: number;
  longitude: number;
  address: string;
}

/**
 * Optional user location used to bias autocomplete results. Compatible with
 * a {@link LocationData} object (which also carries latitude/longitude).
 */
export interface UserLocationBias {
  latitude: number;
  longitude: number;
}

// --- Raw (untyped) Google API JSON shapes, narrowed locally ---------------

interface TextSearchApiResponse {
  places?: Array<{
    id?: string;
    displayName?: { text?: string };
    formattedAddress?: string;
    location?: { latitude: number; longitude: number };
  }>;
}

interface PlacePrediction {
  placeId?: string;
  text?: { text?: string };
  structuredFormat?: { mainText?: { text?: string } };
  types?: string[];
}

interface AutocompleteSuggestion {
  placePrediction?: PlacePrediction;
}

interface AutocompleteApiResponse {
  suggestions?: AutocompleteSuggestion[];
}

interface PlaceDetailsApiResponse {
  location?: { latitude: number; longitude: number };
  formattedAddress?: string;
}

/**
 * Popular chain businesses categorized by type
 * This provides instant suggestions without API calls
 */
export const POPULAR_CHAINS: PopularChainsMap = {
  'Pharmacies': [
    { name: 'CVS Pharmacy', category: 'Pharmacy' },
    { name: 'Walgreens', category: 'Pharmacy' },
    { name: 'Rite Aid', category: 'Pharmacy' },
    { name: 'Duane Reade', category: 'Pharmacy' },
  ],
  'Grocery Stores': [
    { name: 'Whole Foods', category: 'Grocery' },
    { name: 'Trader Joe\'s', category: 'Grocery' },
    { name: 'Safeway', category: 'Grocery' },
    { name: 'Kroger', category: 'Grocery' },
    { name: 'Publix', category: 'Grocery' },
    { name: 'Stop & Shop', category: 'Grocery' },
    { name: 'Giant Food', category: 'Grocery' },
    { name: 'Albertsons', category: 'Grocery' },
  ],
  'Retail Stores': [
    { name: 'Target', category: 'Retail' },
    { name: 'Walmart', category: 'Retail' },
    { name: 'Costco', category: 'Retail' },
    { name: 'Best Buy', category: 'Electronics' },
    { name: 'Home Depot', category: 'Home Improvement' },
    { name: 'Lowe\'s', category: 'Home Improvement' },
    { name: 'Staples', category: 'Office Supplies' },
  ],
  'Coffee Shops': [
    { name: 'Starbucks', category: 'Coffee' },
    { name: 'Dunkin\'', category: 'Coffee' },
    { name: 'Peet\'s Coffee', category: 'Coffee' },
    { name: 'The Coffee Bean & Tea Leaf', category: 'Coffee' },
  ],
  'Fast Food': [
    { name: 'McDonald\'s', category: 'Fast Food' },
    { name: 'Subway', category: 'Fast Food' },
    { name: 'Chipotle', category: 'Fast Food' },
    { name: 'Panera Bread', category: 'Fast Food' },
    { name: 'Chick-fil-A', category: 'Fast Food' },
    { name: 'Taco Bell', category: 'Fast Food' },
    { name: 'KFC', category: 'Fast Food' },
  ],
  'Gas Stations': [
    { name: 'Shell', category: 'Gas Station' },
    { name: 'Chevron', category: 'Gas Station' },
    { name: 'BP', category: 'Gas Station' },
    { name: 'Exxon', category: 'Gas Station' },
    { name: 'Mobil', category: 'Gas Station' },
  ],
  'Banks': [
    { name: 'Chase Bank', category: 'Bank' },
    { name: 'Bank of America', category: 'Bank' },
    { name: 'Wells Fargo', category: 'Bank' },
    { name: 'Citibank', category: 'Bank' },
  ],
};

/**
 * Search for nearby places matching a business name
 * @param latitude - Current latitude
 * @param longitude - Current longitude
 * @param businessName - Name of the business/chain to search for
 * @param radius - Search radius in meters (max 50000)
 * @returns Array of matching places with coordinates, or null on error/no key
 */
export const findNearbyChainLocations = async (
  latitude: number,
  longitude: number,
  businessName: string,
  radius: number = 5000
): Promise<NearbyPlaceResult[] | null> => {
  try {
    // If no API key is set, fall back to simple name matching
    if (!GOOGLE_PLACES_API_KEY || GOOGLE_PLACES_API_KEY === 'YOUR_API_KEY_HERE') {
      console.warn('Google Places API key not configured. Using fallback location matching.');
      return null;
    }

    // Places API v1 text search — same API family as the rest of this file,
    // so one key restricted to "Places API (New)" covers every request. (The
    // legacy nearbysearch endpoint used before required separately enabling
    // the legacy API, which silently broke chain reminders on restricted keys.)
    const response = await fetchWithTimeout(TEXT_SEARCH_URL, {
      method: 'POST',
      headers: placesApiHeaders(
        'places.id,places.displayName,places.formattedAddress,places.location'
      ),
      body: JSON.stringify({
        textQuery: businessName,
        locationBias: {
          circle: {
            center: { latitude, longitude },
            // API accepts 0–50000 metres.
            radius: Math.min(Math.max(radius, 0), 50000),
          },
        },
        pageSize: CHAIN_PAGE_SIZE,
        languageCode: 'en',
      }),
    });

    const data = (await response.json()) as TextSearchApiResponse;

    if (!response.ok) {
      console.error('Places text search error:', response.status, data);
      return null;
    }

    if (data.places && data.places.length > 0) {
      // Some place types come back without coordinates; force-unwrapping
      // would throw inside .map and (via the catch) silently drop ALL
      // results. Filter to results with finite coordinates first.
      return data.places
        .filter(
          (place) =>
            Number.isFinite(place.location?.latitude) &&
            Number.isFinite(place.location?.longitude)
        )
        .map((place): NearbyPlaceResult => ({
          name: place.displayName?.text || businessName,
          address: place.formattedAddress,
          latitude: place.location!.latitude,
          longitude: place.location!.longitude,
          placeId: place.id,
        }));
    }

    return [];
  } catch (error) {
    console.error('Error fetching nearby chain locations:', error);
    return null;
  }
};

const CHAIN_PAGE_SIZE = 20;
/** Shops rarely open or close: look the same area up again after a day. */
const CHAIN_CACHE_TTL_MS = 24 * 60 * 60 * 1000;
/** A full page means there may be more shops nearby than we were told about. */
const CHAIN_FULL_PAGE_REACH_M = 1000;

interface ChainCacheEntry {
  latitude: number;
  longitude: number;
  /** Metres around the search point that the list can be trusted for. */
  reach: number;
  fetchedAt: number;
  places: NearbyPlaceResult[];
}

// Last lookup per business name. The app checks the location every 30 seconds
// or 50 metres; without this each check would be a paid request.
const chainCache = new Map<string, ChainCacheEntry>();

async function getChainLocations(
  latitude: number,
  longitude: number,
  businessName: string,
  searchRadius: number,
  proximityRadius: number
): Promise<NearbyPlaceResult[]> {
  const key = businessName.trim().toLowerCase();
  const cached = chainCache.get(key);
  if (
    cached &&
    Date.now() - cached.fetchedAt < CHAIN_CACHE_TTL_MS &&
    calculateDistance(latitude, longitude, cached.latitude, cached.longitude) +
      proximityRadius <=
      cached.reach
  ) {
    return cached.places;
  }

  const places = await findNearbyChainLocations(
    latitude,
    longitude,
    businessName,
    searchRadius
  );
  // Offline or refused: the old list is better than nothing. Not stored, so
  // the next check tries again.
  if (!places) return cached?.places ?? [];

  chainCache.set(key, {
    latitude,
    longitude,
    reach:
      places.length >= CHAIN_PAGE_SIZE
        ? Math.min(searchRadius, CHAIN_FULL_PAGE_REACH_M)
        : searchRadius,
    fetchedAt: Date.now(),
    places,
  });
  return places;
}

/**
 * Check if current location matches any nearby chain locations. Distances are
 * worked out on the device; the Places API is only asked again after leaving
 * the area already looked up.
 * @param currentLat - Current latitude
 * @param currentLng - Current longitude
 * @param businessName - Name of the business/chain
 * @param searchRadius - How far to search for chain locations (default 5km)
 * @param proximityRadius - How close to be to trigger (default 200m)
 * @returns Matching location or null
 */
export const checkChainProximity = async (
  currentLat: number,
  currentLng: number,
  businessName: string,
  searchRadius: number = 5000,
  proximityRadius: number = 200
): Promise<NearbyPlaceWithDistance | null> => {
  try {
    const nearbyLocations = await getChainLocations(
      currentLat,
      currentLng,
      businessName,
      searchRadius,
      proximityRadius
    );

    // Calculate distance to each location
    for (const location of nearbyLocations) {
      const distance = calculateDistance(
        currentLat,
        currentLng,
        location.latitude,
        location.longitude
      );

      // If within proximity radius, return this location
      if (distance <= proximityRadius) {
        return {
          ...location,
          distance,
        };
      }
    }

    return null;
  } catch (error) {
    console.error('Error checking chain proximity:', error);
    return null;
  }
};

/**
 * Calculate distance between two coordinates using Haversine formula
 * @param lat1 - Latitude of point 1
 * @param lon1 - Longitude of point 1
 * @param lat2 - Latitude of point 2
 * @param lon2 - Longitude of point 2
 * @returns Distance in meters
 */
function calculateDistance(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371000; // Earth's radius in meters
  const φ1 = (lat1 * Math.PI) / 180;
  const φ2 = (lat2 * Math.PI) / 180;
  const Δφ = ((lat2 - lat1) * Math.PI) / 180;
  const Δλ = ((lon2 - lon1) * Math.PI) / 180;

  const a =
    Math.sin(Δφ / 2) * Math.sin(Δφ / 2) +
    Math.cos(φ1) * Math.cos(φ2) * Math.sin(Δλ / 2) * Math.sin(Δλ / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  return R * c; // Distance in meters
}

/**
 * Search for business chains by name
 * Returns both popular chains and API results
 * @param query - Search query
 * @returns Array of matching businesses
 */
export const searchBusinessChains = async (query: string): Promise<ChainSearchResult[]> => {
  if (!query || query.length < 2) {
    // Return all popular chains if no query
    const allChains: ChainSearchResult[] = [];
    Object.entries(POPULAR_CHAINS).forEach(([category, chains]) => {
      chains.forEach(chain => {
        allChains.push({ ...chain, categoryGroup: category });
      });
    });
    return allChains;
  }

  const results: ChainSearchResult[] = [];
  const lowerQuery = query.toLowerCase();

  // Search popular chains first (instant, no API call)
  Object.entries(POPULAR_CHAINS).forEach(([categoryGroup, chains]) => {
    chains.forEach(chain => {
      if (chain.name.toLowerCase().includes(lowerQuery)) {
        results.push({
          ...chain,
          categoryGroup,
          source: 'popular',
        });
      }
    });
  });

  // If API key is configured, also search via Google Places
  if (GOOGLE_PLACES_API_KEY && GOOGLE_PLACES_API_KEY !== 'YOUR_API_KEY_HERE') {
    try {
      const apiResults = await searchBusinessesViaAPI(query);
      if (apiResults && apiResults.length > 0) {
        // Add API results that aren't already in popular chains
        apiResults.forEach(result => {
          const exists = results.some(r => r.name.toLowerCase() === result.name.toLowerCase());
          if (!exists) {
            results.push({
              ...result,
              source: 'api',
            });
          }
        });
      }
    } catch (error) {
      console.error('Error searching businesses via API:', error);
    }
  }

  return results;
};

/**
 * Search businesses using Google Places Autocomplete API (New v1 API)
 * @param query - Search query
 * @returns Array of business suggestions
 */
async function searchBusinessesViaAPI(query: string): Promise<BusinessSuggestion[]> {
  try {
    const requestBody = {
      input: query,
      includedPrimaryTypes: ['establishment'],
      languageCode: 'en',
    };

    const response = await fetchWithTimeout(AUTOCOMPLETE_API_URL, {
      method: 'POST',
      headers: placesApiHeaders(),
      body: JSON.stringify(requestBody),
    });

    const data = (await response.json()) as AutocompleteApiResponse;

    if (!response.ok) {
      console.error('Autocomplete API error:', response.status, data);
      return [];
    }

    if (data.suggestions && data.suggestions.length > 0) {
      // Extract business names from suggestions
      return data.suggestions
        .map((suggestion): BusinessSuggestion | null => {
          const prediction = suggestion.placePrediction;
          if (!prediction) return null;

          const businessName = prediction.structuredFormat?.mainText?.text ||
                              prediction.text?.text ||
                              'Unknown';

          return {
            name: businessName,
            fullDescription: prediction.text?.text || '',
            placeId: prediction.placeId,
            category: prediction.types?.[0] || 'Business',
          };
        })
        .filter((business): business is BusinessSuggestion => business !== null)
        .filter((business, index, self) =>
          // Remove duplicates by name
          index === self.findIndex(b => b.name === business.name)
        )
        .slice(0, 10); // Limit to 10 results
    }

    return [];
  } catch (error) {
    console.error('Error in searchBusinessesViaAPI:', error);
    return [];
  }
}

/**
 * Get a flat list of all popular chain names for quick filtering
 * @returns Array of popular chain names
 */
export const getPopularChainNames = (): string[] => {
  const names: string[] = [];
  Object.values(POPULAR_CHAINS).forEach(chains => {
    chains.forEach(chain => names.push(chain.name));
  });
  return names;
};

/**
 * Universal autocomplete search for any place (business, address, landmark)
 * Returns results with coordinates - works like Google Maps search
 * @param query - Search query (business name, address, etc)
 * @param userLocation - Optional user location for biasing results {latitude, longitude}
 * @returns Array of place suggestions with full details
 */
export const autocompleteSearch = async (
  query: string,
  userLocation: UserLocationBias | LocationData | null = null
): Promise<PlaceResult[]> => {
  try {
    debugLog('[autocompleteSearch] Query:', query);

    if (!query || query.length < 2) {
      debugLog('[autocompleteSearch] Query too short');
      return [];
    }

    if (!GOOGLE_PLACES_API_KEY) {
      throw new PlacesApiKeyError('No Places API key is set for this platform.');
    }

    // New Places API (v1) - uses POST with JSON body
    debugLog('[autocompleteSearch] Using New Places API (v1)');

    // Build request body
    const requestBody: {
      input: string;
      includedPrimaryTypes: string[];
      languageCode: string;
      locationBias?: {
        circle: {
          center: { latitude: number; longitude: number };
          radius: number;
        };
      };
    } = {
      input: query,
      includedPrimaryTypes: ['street_address', 'establishment', 'geocode'],
      languageCode: 'en',
    };

    // Add location bias if user location is available (50km radius - API max is 50,000m)
    if (userLocation && userLocation.latitude && userLocation.longitude) {
      requestBody.locationBias = {
        circle: {
          center: {
            latitude: userLocation.latitude,
            longitude: userLocation.longitude,
          },
          radius: 50000.0, // 50km (~31 miles) - max allowed by API
        },
      };
      debugLog('[autocompleteSearch] Using location bias:', userLocation);
    }

    const response = await fetchWithTimeout(AUTOCOMPLETE_API_URL, {
      method: 'POST',
      headers: placesApiHeaders(),
      body: JSON.stringify(requestBody),
    });

    const data = (await response.json()) as AutocompleteApiResponse;
    debugLog('[autocompleteSearch] Response:', data);

    if (!response.ok) {
      console.error('Autocomplete API error:', response.status, data);
      // A 400/401/403 here is a configuration problem (expired / invalid /
      // unrestricted key, or the Places API not enabled) — not "no matches".
      // Throw so the UI can show "search unavailable" instead of a misleading
      // empty-results state.
      if (response.status === 400 || response.status === 401 || response.status === 403) {
        throw new PlacesApiKeyError(
          (data as any)?.error?.message || 'Places API request was rejected.'
        );
      }
      return [];
    }

    if (data.suggestions && data.suggestions.length > 0) {
      debugLog('[autocompleteSearch] Found', data.suggestions.length, 'suggestions');

      // Get place details for each suggestion to get coordinates (up to 15 results)
      const placesWithDetails = await Promise.all(
        data.suggestions.slice(0, 15).map(async (suggestion): Promise<PlaceResult | null> => {
          const placeId = suggestion.placePrediction?.placeId;
          if (!placeId) return null;

          const details = await getPlaceDetailsNew(placeId);

          return {
            placeId: placeId,
            name: suggestion.placePrediction?.structuredFormat?.mainText?.text ||
                  suggestion.placePrediction?.text?.text ||
                  'Unknown',
            address: suggestion.placePrediction?.text?.text || '',
            latitude: details?.latitude ?? null,
            longitude: details?.longitude ?? null,
            types: suggestion.placePrediction?.types || [],
          };
        })
      );

      const filtered = placesWithDetails.filter(
        (place): place is PlaceResult =>
          place !== null && place.latitude !== null && place.longitude !== null
      );
      debugLog('[autocompleteSearch] Returning', filtered.length, 'places with coordinates');
      return filtered;
    }

    debugLog('[autocompleteSearch] No suggestions found');
    return [];
  } catch (error) {
    // Let key/config errors propagate so the UI can show "search unavailable".
    if (error instanceof PlacesApiKeyError) throw error;
    console.error('Error in autocomplete search:', error);
    return [];
  }
};

/**
 * Get detailed information about a place using New Places API (v1)
 * @param placeId - Google Place ID
 * @returns Place details with coordinates
 */
export const getPlaceDetailsNew = async (placeId: string): Promise<PlaceDetails | null> => {
  try {
    // Encode the untrusted placeId before putting it in the URL path so a
    // value containing /, ?, # or .. can't alter the request target.
    const url = `${PLACE_DETAILS_URL}/${encodeURIComponent(placeId)}`;

    const response = await fetchWithTimeout(url, {
      method: 'GET',
      headers: placesApiHeaders('id,location,formattedAddress'),
    });

    const data = (await response.json()) as PlaceDetailsApiResponse;

    if (!response.ok) {
      console.error('Place Details API error:', response.status, data);
      return null;
    }

    if (data.location) {
      return {
        latitude: data.location.latitude,
        longitude: data.location.longitude,
        address: data.formattedAddress || '',
      };
    }

    return null;
  } catch (error) {
    console.error('Error getting place details:', error);
    return null;
  }
};
