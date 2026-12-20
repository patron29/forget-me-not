import React, { useEffect, useState } from 'react';
import { Alert, Modal, Platform, Text, View } from 'react-native';
import type { AlertButton } from 'react-native';
import { useTheme } from '../utils/ThemeContext';
import { Button } from './ui';

interface Dialog {
  title?: string | null;
  message?: string | null;
  buttons: readonly AlertButton[];
}

/**
 * Shows Alert.alert calls in the browser. react-native-web ships an empty
 * Alert, so without this every question and message in the app is silently
 * dropped there. Phones keep their own system dialogs.
 */
export default function DialogHost() {
  const { colors, typography } = useTheme();
  const [queue, setQueue] = useState<Dialog[]>([]);
  const dialog = queue[0];

  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const original = Alert.alert;
    Alert.alert = (title, message, buttons) => {
      setQueue((current) => [...current, { title, message, buttons: buttons?.length ? buttons : [{ text: 'OK' }] }]);
    };
    return () => {
      Alert.alert = original;
    };
  }, []);

  if (!dialog) return null;

  const choose = (button?: AlertButton) => {
    setQueue((current) => current.slice(1));
    button?.onPress?.();
  };

  return (
    <Modal visible transparent animationType="fade" onRequestClose={() => choose(dialog.buttons.find((b) => b.style === 'cancel'))}>
      <View className="flex-1 items-center justify-center p-6" style={{ backgroundColor: colors.overlay }}>
        <View
          className="w-full p-6"
          style={{ maxWidth: 400, borderRadius: 24, backgroundColor: colors.surface }}
          accessibilityRole="alert"
        >
          <Text style={[typography.title, { color: colors.text }]}>{dialog.title}</Text>
          {dialog.message ? (
            <Text style={[typography.body, { color: colors.textSecondary, lineHeight: 23, marginTop: 8 }]}>
              {dialog.message}
            </Text>
          ) : null}
          <View className="flex-row flex-wrap justify-end" style={{ gap: 10, marginTop: 22 }}>
            {dialog.buttons.map((button) => (
              <Button
                key={button.text}
                label={button.text ?? 'OK'}
                tone={button.style === 'cancel' ? 'quiet' : button.style === 'destructive' ? 'danger' : 'primary'}
                onPress={() => choose(button)}
              />
            ))}
          </View>
        </View>
      </View>
    </Modal>
  );
}
