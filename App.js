import "./global.css";
import React from 'react';
import { Platform, StatusBar, useWindowDimensions } from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import ReminderListScreen from './src/screens/ReminderListScreen';
import ReminderHistoryScreen from './src/screens/ReminderHistoryScreen';
import LocationsScreen from './src/screens/LocationsScreen';
import SettingsScreen from './src/screens/SettingsScreen';
import PaywallScreen from './src/screens/PaywallScreen';
import TermsScreen from './src/screens/TermsScreen';
import PrivacyScreen from './src/screens/PrivacyScreen';
import { ReminderProvider } from './src/utils/ReminderContext';
import { SubscriptionProvider } from './src/utils/SubscriptionContext';
import { ThemeProvider, useTheme } from './src/utils/ThemeContext';
import DialogHost from './src/components/DialogHost';
import ErrorBoundary from './src/components/ErrorBoundary';

const Tab = createBottomTabNavigator();
const Stack = createNativeStackNavigator();

const TABS = [
  { name: 'Reminders', component: ReminderListScreen, icon: 'notifications' },
  { name: 'Places', component: LocationsScreen, icon: 'location' },
  { name: 'Done', component: ReminderHistoryScreen, icon: 'checkmark-circle' },
  { name: 'Settings', component: SettingsScreen, icon: 'settings' },
];

// The web address of each screen. vercel.json has to serve every one of them.
export const linking = {
  enabled: Platform.OS === 'web',
  prefixes: [],
  config: {
    initialRouteName: 'Main',
    screens: {
      Main: {
        path: 'Main',
        screens: Object.fromEntries(TABS.map(({ name }) => [name, name])),
      },
      Paywall: 'Paywall',
      Terms: 'Terms',
      Privacy: 'Privacy',
    },
  },
};

function TabNavigator() {
  const { colors } = useTheme();
  // A side bar suits tablets and wide browser windows better than a bottom bar.
  const isWide = useWindowDimensions().width >= 768;
  const insets = useSafeAreaInsets();

  return (
    <Tab.Navigator
      screenOptions={{
        headerShown: false,
        tabBarPosition: isWide ? 'left' : 'bottom',
        tabBarActiveTintColor: colors.primary,
        tabBarActiveBackgroundColor: isWide ? colors.primaryLight : undefined,
        tabBarInactiveTintColor: colors.textSecondary,
        tabBarStyle: {
          backgroundColor: colors.surface,
          borderColor: colors.border,
          elevation: 0,
          // The default bar is too low for labels of this size.
          ...(isWide ? { width: 220, minWidth: 220 } : { height: 60 + insets.bottom, paddingTop: 4 }),
        },
        tabBarLabelStyle: { fontSize: isWide ? 16 : 12, fontWeight: '600' },
      }}
    >
      {TABS.map(({ name, component, icon }) => (
        <Tab.Screen
          key={name}
          name={name}
          component={component}
          options={{
            tabBarIcon: ({ focused, color, size }) => (
              <Ionicons name={focused ? icon : `${icon}-outline`} size={size} color={color} />
            ),
          }}
        />
      ))}
    </Tab.Navigator>
  );
}

function AppContent() {
  const { isDark, colors } = useTheme();

  return (
    <>
      <StatusBar
        barStyle={isDark ? "light-content" : "dark-content"}
        backgroundColor={colors.background}
      />
      <NavigationContainer
        linking={linking}
        theme={{
          dark: isDark,
          colors: {
            primary: colors.primary,
            background: colors.background,
            card: colors.surface,
            text: colors.text,
            border: colors.border,
            notification: colors.primary,
          },
          fonts: {
            regular: {
              fontFamily: 'System',
              fontWeight: '400',
            },
            medium: {
              fontFamily: 'System',
              fontWeight: '500',
            },
            bold: {
              fontFamily: 'System',
              fontWeight: '700',
            },
            heavy: {
              fontFamily: 'System',
              fontWeight: '900',
            },
          },
        }}
      >
        <Stack.Navigator>
          <Stack.Screen
            name="Main"
            component={TabNavigator}
            options={{ headerShown: false }}
          />
          <Stack.Screen
            name="Paywall"
            component={PaywallScreen}
            options={{
              headerShown: false,
              presentation: 'modal',
            }}
          />
          <Stack.Screen
            name="Terms"
            component={TermsScreen}
            options={{
              headerShown: false,
            }}
          />
          <Stack.Screen
            name="Privacy"
            component={PrivacyScreen}
            options={{
              headerShown: false,
            }}
          />
        </Stack.Navigator>
      </NavigationContainer>
      <DialogHost />
    </>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <SafeAreaProvider>
        <ThemeProvider>
          <SubscriptionProvider>
            <ReminderProvider>
              <AppContent />
            </ReminderProvider>
          </SubscriptionProvider>
        </ThemeProvider>
      </SafeAreaProvider>
    </ErrorBoundary>
  );
}
