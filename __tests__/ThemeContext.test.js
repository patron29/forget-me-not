import React from 'react';
import { Text } from 'react-native';
import { render, waitFor, act } from '@testing-library/react-native';
import { Appearance, useColorScheme } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { ThemeProvider, useTheme } from '../src/utils/ThemeContext';

jest.mock('react-native/Libraries/Utilities/useColorScheme');

let captured;
function Capture() {
  captured = useTheme();
  return <Text>{captured.isDark ? 'dark' : 'light'}</Text>;
}

function renderProvider() {
  return render(
    <ThemeProvider>
      <Capture />
    </ThemeProvider>
  );
}

describe('ThemeContext', () => {
  beforeEach(async () => {
    captured = undefined;
    await AsyncStorage.clear();
    jest.clearAllMocks();
    useColorScheme.mockReturnValue('light');
  });

  it('exposes design tokens (spacing, radius, typography, elevation)', async () => {
    renderProvider();
    await waitFor(() => expect(captured.isLoaded).toBe(true));
    expect(captured.spacing.md).toBe(12);
    expect(captured.radius.full).toBe(9999);
    expect(captured.typography.title).toBeDefined();
    expect(captured.elevation.sm).toBeDefined();
  });

  it('follows the system color scheme by default', async () => {
    useColorScheme.mockReturnValue('dark');
    renderProvider();
    await waitFor(() => expect(captured.isLoaded).toBe(true));
    expect(captured.themeMode).toBe('system');
    expect(captured.isDark).toBe(true);
  });

  it('respects an explicit saved preference over the system scheme', async () => {
    useColorScheme.mockReturnValue('dark');
    await AsyncStorage.setItem('app-theme-preference', 'light');
    renderProvider();
    await waitFor(() => expect(captured.isLoaded).toBe(true));
    expect(captured.themeMode).toBe('light');
    expect(captured.isDark).toBe(false); // explicit light beats system dark
  });

  it('setTheme persists the choice and updates isDark', async () => {
    useColorScheme.mockReturnValue('light');
    renderProvider();
    await waitFor(() => expect(captured.isLoaded).toBe(true));

    await act(async () => {
      await captured.setTheme('dark');
    });

    expect(captured.isDark).toBe(true);
    expect(await AsyncStorage.getItem('app-theme-preference')).toBe('dark');
  });

  it('provides a different palette for dark vs light', async () => {
    useColorScheme.mockReturnValue('light');
    const { rerender } = renderProvider();
    await waitFor(() => expect(captured.isLoaded).toBe(true));
    const lightBg = captured.colors.background;

    await act(async () => {
      await captured.setTheme('dark');
    });
    expect(captured.colors.background).not.toBe(lightBg);
  });

  it('follows the phone when it turns dark while the app is open', async () => {
    let change;
    const remove = jest.fn();
    const listen = jest.spyOn(Appearance, 'addChangeListener').mockImplementation((listener) => {
      change = listener;
      return { remove };
    });
    const { unmount } = renderProvider();
    await waitFor(() => expect(captured.isLoaded).toBe(true));
    act(() => change({ colorScheme: 'dark' }));
    expect(captured.isDark).toBe(true);
    unmount();
    expect(remove).toHaveBeenCalledTimes(1);
    listen.mockRestore();
  });

  it('still works when the choice cannot be read or saved', async () => {
    const read = jest.spyOn(AsyncStorage, 'getItem').mockRejectedValue(new Error('broken'));
    const write = jest.spyOn(AsyncStorage, 'setItem').mockRejectedValue(new Error('full'));
    renderProvider();
    await waitFor(() => expect(captured.isLoaded).toBe(true));
    await act(async () => {
      await captured.setTheme('dark');
    });
    expect(captured.isDark).toBe(true);
    read.mockRestore();
    write.mockRestore();
  });

  it('cannot be used outside its provider', () => {
    expect(() => render(<Capture />)).toThrow('useTheme must be used within a ThemeProvider');
  });
});
