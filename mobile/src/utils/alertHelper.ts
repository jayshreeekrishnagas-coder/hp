import { Alert, AlertButton, Platform } from 'react-native';

/**
 * Cross-platform alert helper.
 * On React Native Web (`react-native-web`), `Alert.alert` is a no-op,
 * so this falls back to `window.alert` / `window.confirm` and executes button callbacks.
 */
export function showAlert(
  title: string,
  message?: string,
  buttons?: AlertButton[]
): void {
  if (Platform.OS !== 'web') {
    Alert.alert(title, message, buttons);
    return;
  }

  const fullText = message ? `${title}\n\n${message}` : title;

  if (!buttons || buttons.length === 0) {
    window.alert(fullText);
    return;
  }

  if (buttons.length === 1) {
    window.alert(fullText);
    buttons[0].onPress?.();
    return;
  }

  // Two or more buttons: use confirm where OK triggers the primary/first action and Cancel triggers the secondary/last
  const primary = buttons.find((b) => b.style !== 'cancel') || buttons[0];
  const secondary = buttons.find((b) => b !== primary) || buttons[buttons.length - 1];
  const confirmed = window.confirm(
    `${fullText}\n\n[OK] ${primary.text || 'Confirm'}  |  [Cancel] ${secondary?.text || 'Cancel'}`
  );
  if (confirmed) {
    primary.onPress?.();
  } else {
    secondary?.onPress?.();
  }
}
