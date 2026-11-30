import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  Image,
  Modal,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, typography, spacing, borderRadius } from '../theme';
import { Button, Input, Card } from '../components';
import { useAuthStore } from '../store/useAuthStore';
import { apiClient } from '../services/api';
import { getErrorMessage } from '../utils/errorHelper';

interface LoginScreenProps {
  navigation: any;
}

export const LoginScreen: React.FC<LoginScreenProps> = ({ navigation }) => {
  const [mobile, setMobile] = useState('9876543210');
  const [password, setPassword] = useState('Owner@SKG2026!');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [showForgotModal, setShowForgotModal] = useState(false);

  const { login } = useAuthStore();

  const handleLogin = async () => {
    setErrorMsg('');
    if (!mobile.trim()) {
      setErrorMsg('Please enter your 10-digit mobile number.');
      return;
    }
    if (mobile.trim().length < 10) {
      setErrorMsg('Mobile number must be a valid 10-digit number.');
      return;
    }
    if (!password.trim()) {
      setErrorMsg('Please enter your owner account password.');
      return;
    }
    if (password.length < 6) {
      setErrorMsg('Password must be at least 6 characters.');
      return;
    }

    try {
      setLoading(true);
      const res = await apiClient.post('/auth/login', {
        mobile: mobile.trim(),
        password: password.trim(),
      });

      if (res.data.success) {
        await login(res.data.token, res.data.owner);
        navigation.replace('MainTabs');
      } else {
        setErrorMsg(res.data.message || 'Login failed. Please check your credentials.');
      }
    } catch (err: any) {
      const msg = getErrorMessage(err, 'Unable to connect to server. Check network connection.');
      setErrorMsg(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={styles.keyboardView}
    >
      <ScrollView contentContainerStyle={styles.scrollContainer} keyboardShouldPersistTaps="handled">
        {/* Header with Agency Logo */}
        <View style={styles.header}>
          <View style={styles.logoBadge}>
            <Image
              source={require('../../assets/logo.png')}
              style={styles.logoImage}
              resizeMode="contain"
            />
          </View>
          <Text style={styles.title}>Shree Krishna Gas Agency</Text>
          <View style={styles.portalTagRow}>
            <View style={styles.redIndicator} />
            <Text style={styles.subtitle}>Owner Portal Login</Text>
          </View>
        </View>

        <Card style={styles.loginCard}>
          <Text style={styles.cardHeader}>Welcome Back</Text>
          <Text style={styles.cardSubHeader}>Sign in to manage agency customers and documents</Text>

          {Boolean(errorMsg) && (
            <View style={styles.errorBox}>
              <Ionicons name="alert-circle" size={18} color={colors.error} />
              <Text style={styles.errorText}>{errorMsg}</Text>
            </View>
          )}

          <Input
            label="Owner Mobile Number"
            placeholder="e.g. 9876543210"
            keyboardType="phone-pad"
            maxLength={10}
            value={mobile}
            onChangeText={setMobile}
            leftIcon={<Ionicons name="call-outline" size={20} color={colors.primary} />}
          />

          <Input
            label="Password"
            placeholder="Enter your password"
            isPassword
            value={password}
            onChangeText={setPassword}
            leftIcon={<Ionicons name="lock-closed-outline" size={20} color={colors.primary} />}
          />

          <Button
            title="Sign In"
            onPress={handleLogin}
            loading={loading}
            variant="primary"
            size="lg"
            style={styles.signInButton}
          />

          <Button
            title="Forgot Password / Account Recovery"
            onPress={() => setShowForgotModal(true)}
            variant="outline"
            size="sm"
            style={styles.forgotButton}
          />
        </Card>

        <View style={styles.securityNote}>
          <Ionicons name="shield-checkmark" size={16} color={colors.secondary} />
          <Text style={styles.securityText}>
            Secured internal application. Restricted to authorized agency owner only.
          </Text>
        </View>
      </ScrollView>

      {/* Forgot Password Modal */}
      <Modal visible={showForgotModal} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={styles.recoveryModal}>
            <View style={styles.recoveryIconCircle}>
              <Ionicons name="key-outline" size={30} color={colors.secondary} />
            </View>
            <Text style={styles.modalTitle}>Owner Account Recovery</Text>
            <Text style={styles.modalBody}>
              For security reasons, owner credentials can be re-seeded or recovered via the secure
              backend console. Contact your system technical administrator or run the controlled
              database seed command on the server.
            </Text>
            <Button
              title="Close"
              variant="primary"
              size="md"
              onPress={() => setShowForgotModal(false)}
              style={styles.modalCloseBtn}
            />
          </View>
        </View>
      </Modal>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  keyboardView: {
    flex: 1,
    backgroundColor: colors.background,
  },
  scrollContainer: {
    flexGrow: 1,
    padding: spacing.base,
    justifyContent: 'center',
  },
  header: {
    alignItems: 'center',
    marginBottom: spacing.xl,
  },
  logoBadge: {
    width: 96,
    height: 96,
    borderRadius: 48,
    backgroundColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.md,
    elevation: 6,
    shadowColor: colors.shadow,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.15,
    shadowRadius: 6,
    borderWidth: 2,
    borderColor: colors.secondary, // Red accent
    overflow: 'hidden',
    padding: 8,
  },
  logoImage: {
    width: '100%',
    height: '100%',
  },
  title: {
    fontSize: typography.fontSizes.xl,
    fontWeight: typography.fontWeights.bold,
    color: colors.primary, // Royal Blue
    textAlign: 'center',
    letterSpacing: 0.2,
  },
  portalTagRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 4,
  },
  redIndicator: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.secondary,
    marginRight: 6,
  },
  subtitle: {
    fontSize: typography.fontSizes.sm,
    color: colors.textSecondary,
    fontWeight: typography.fontWeights.medium,
  },
  loginCard: {
    padding: spacing.xl,
    borderTopWidth: 4,
    borderTopColor: colors.primary, // Blue accent bar on top
  },
  cardHeader: {
    fontSize: typography.fontSizes.lg,
    fontWeight: typography.fontWeights.bold,
    color: colors.text,
  },
  cardSubHeader: {
    fontSize: typography.fontSizes.xs,
    color: colors.textSecondary,
    marginBottom: spacing.lg,
    marginTop: 2,
  },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.lightRed,
    borderWidth: 1,
    borderColor: '#FECACA',
    padding: spacing.md,
    borderRadius: borderRadius.md,
    marginBottom: spacing.md,
  },
  errorText: {
    color: colors.error,
    fontSize: typography.fontSizes.xs,
    marginLeft: spacing.sm,
    flex: 1,
    fontWeight: typography.fontWeights.medium,
  },
  signInButton: {
    marginTop: spacing.sm,
    backgroundColor: colors.primary,
  },
  forgotButton: {
    marginTop: spacing.md,
    borderColor: colors.primary,
  },
  securityNote: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: spacing.xl,
    paddingHorizontal: spacing.lg,
  },
  securityText: {
    fontSize: typography.fontSizes.xs,
    color: colors.textSecondary,
    marginLeft: 6,
    textAlign: 'center',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.xl,
  },
  recoveryModal: {
    backgroundColor: colors.white,
    borderRadius: borderRadius.lg,
    padding: spacing.xl,
    alignItems: 'center',
    width: '100%',
    maxWidth: 360,
  },
  recoveryIconCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: colors.lightRed,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.sm,
  },
  modalTitle: {
    fontSize: typography.fontSizes.lg,
    fontWeight: typography.fontWeights.bold,
    color: colors.text,
    marginBottom: spacing.xs,
  },
  modalBody: {
    fontSize: typography.fontSizes.sm,
    color: colors.textSecondary,
    textAlign: 'center',
    lineHeight: typography.lineHeights.sm,
    marginBottom: spacing.lg,
  },
  modalCloseBtn: {
    width: '100%',
  },
});
