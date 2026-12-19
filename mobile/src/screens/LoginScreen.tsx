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
  TouchableOpacity,
  StatusBar,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { colors, typography, spacing, borderRadius } from '../theme';
import { Button, Input } from '../components';
import { useAuthStore } from '../store/useAuthStore';
import { apiClient } from '../services/api';
import { getErrorMessage } from '../utils/errorHelper';

interface LoginScreenProps {
  navigation: any;
}

export const LoginScreen: React.FC<LoginScreenProps> = ({ navigation }) => {
  const insets = useSafeAreaInsets();
  const [mobile, setMobile] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [showForgotModal, setShowForgotModal] = useState(false);

  const { login } = useAuthStore();

  const handleLogin = async () => {
    setErrorMsg('');
    if (!mobile.trim()) {
      setErrorMsg('Please enter your 10-digit owner mobile number.');
      return;
    }
    if (!/^[0-9]{10}$/.test(mobile.trim())) {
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
        navigation.reset({
          index: 0,
          routes: [{ name: 'MainTabs' }],
        });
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
      <StatusBar barStyle="light-content" backgroundColor="#0B1F4D" />

      <ScrollView
        contentContainerStyle={[
          styles.scrollContainer,
          { paddingBottom: Math.max(insets.bottom + 24, 32) },
        ]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {/* Top Modern HP Gas Navy Hero Banner */}
        <View style={[styles.heroBanner, { paddingTop: Math.max(insets.top + 14, 28) }]}>
          <View style={styles.decorCircleRight} />
          <View style={styles.decorCircleLeft} />

          <View style={styles.topRow}>
            <TouchableOpacity
              activeOpacity={0.75}
              onPress={() => navigation.navigate('Welcome')}
              style={styles.welcomeChipBtn}
            >
              <Ionicons name="sparkles-outline" size={14} color="#DBEAFE" />
              <Text style={styles.welcomeChipText}>Highlights</Text>
            </TouchableOpacity>

            <View style={styles.hpTag}>
              <View style={styles.hpRedDot} />
              <Text style={styles.hpTagText}>HP GAS PORTAL</Text>
            </View>
          </View>

          <View style={styles.logoOuterRing}>
            <View style={styles.logoBadge}>
              <Image
                source={require('../../assets/logo.png')}
                style={styles.logoImage}
                resizeMode="contain"
              />
            </View>
          </View>

          <Text style={styles.title}>Shree Krishna Gas Agency</Text>
          <Text style={styles.subtitle}>Authorized Distributor • Umarkhali</Text>
          <View style={styles.bottomRedLine} />
        </View>

        {/* Floating Modern Sign-In Card */}
        <View style={styles.cardWrapper}>
          <View style={styles.loginCard}>
            <View style={styles.cardAccentRow}>
              <View style={[styles.cardAccentSeg, { backgroundColor: colors.primary }]} />
              <View style={[styles.cardAccentSeg, { backgroundColor: colors.secondary, width: 42 }]} />
            </View>

            <Text style={styles.cardHeader}>Owner Sign In</Text>
            <Text style={styles.cardSubHeader}>
              Enter your registered owner credentials to access agency records
            </Text>

            {Boolean(errorMsg) && (
              <View style={styles.errorBox}>
                <Ionicons name="alert-circle" size={18} color={colors.error} />
                <Text style={styles.errorText}>{errorMsg}</Text>
              </View>
            )}

            <Input
              label="Owner Mobile Number (ID)"
              placeholder="Enter 10-digit mobile number"
              keyboardType="phone-pad"
              maxLength={10}
              value={mobile}
              onChangeText={(text) => setMobile(text.replace(/[^0-9]/g, ''))}
              autoComplete="off"
              textContentType="none"
              leftIcon={<Ionicons name="call-outline" size={20} color={colors.primary} />}
            />

            <Input
              label="Password"
              placeholder="Enter your password"
              isPassword
              value={password}
              onChangeText={setPassword}
              autoComplete="off"
              textContentType="none"
              leftIcon={<Ionicons name="lock-closed-outline" size={20} color={colors.primary} />}
            />

            <TouchableOpacity
              activeOpacity={0.85}
              onPress={handleLogin}
              disabled={loading}
              style={[styles.signInButton, loading && styles.signInDisabled]}
            >
              <Text style={styles.signInText}>
                {loading ? 'Signing In...' : 'Sign In to Portal'}
              </Text>
              <View style={styles.signInArrow}>
                <Ionicons name="arrow-forward" size={18} color={colors.primary} />
              </View>
            </TouchableOpacity>

            <TouchableOpacity
              activeOpacity={0.7}
              onPress={() => setShowForgotModal(true)}
              style={styles.forgotLinkBtn}
            >
              <Ionicons name="key-outline" size={15} color={colors.primary} />
              <Text style={styles.forgotLinkText}>Forgot Password / Account Recovery</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.securityNote}>
            <Ionicons name="shield-checkmark" size={16} color={colors.secondary} />
            <Text style={styles.securityText}>
              7-Day Encrypted Session • Restricted to authorized agency owner only
            </Text>
          </View>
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
              For security reasons, owner credentials can be recovered or reset via the secure
              backend console. Contact your technical administrator if you forgot your password.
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
    backgroundColor: '#F4F7FB',
  },
  scrollContainer: {
    flexGrow: 1,
  },
  heroBanner: {
    backgroundColor: '#0F2A66',
    paddingHorizontal: spacing.lg,
    paddingBottom: 62,
    alignItems: 'center',
    borderBottomLeftRadius: 34,
    borderBottomRightRadius: 34,
    overflow: 'hidden',
    position: 'relative',
  },
  decorCircleRight: {
    position: 'absolute',
    top: -55,
    right: -45,
    width: 190,
    height: 190,
    borderRadius: 95,
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
  },
  decorCircleLeft: {
    position: 'absolute',
    bottom: -45,
    left: -45,
    width: 150,
    height: 150,
    borderRadius: 75,
    backgroundColor: 'rgba(201, 40, 42, 0.18)',
  },
  bottomRedLine: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: 4,
    backgroundColor: colors.secondary,
  },
  topRow: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.lg,
  },
  welcomeChipBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: borderRadius.full,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.2)',
  },
  welcomeChipText: {
    color: colors.white,
    fontSize: 11,
    fontWeight: typography.fontWeights.semiBold,
    marginLeft: 5,
  },
  hpTag: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: borderRadius.full,
  },
  hpRedDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: colors.secondary,
    marginRight: 6,
  },
  hpTagText: {
    color: colors.white,
    fontSize: 10,
    fontWeight: typography.fontWeights.bold,
    letterSpacing: 0.8,
  },
  logoOuterRing: {
    width: 102,
    height: 102,
    borderRadius: 51,
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.md,
  },
  logoBadge: {
    width: 88,
    height: 88,
    borderRadius: 44,
    backgroundColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2.5,
    borderColor: colors.secondary,
    overflow: 'hidden',
    padding: 8,
    elevation: 8,
  },
  logoImage: {
    width: '100%',
    height: '100%',
  },
  title: {
    fontSize: typography.fontSizes.xl,
    fontWeight: typography.fontWeights.bold,
    color: colors.white,
    textAlign: 'center',
    letterSpacing: 0.3,
  },
  subtitle: {
    fontSize: typography.fontSizes.xs,
    color: '#BFDBFE',
    marginTop: 4,
    fontWeight: typography.fontWeights.medium,
  },
  cardWrapper: {
    paddingHorizontal: spacing.base,
    marginTop: -36,
  },
  loginCard: {
    backgroundColor: colors.white,
    borderRadius: 24,
    padding: spacing.xl,
    elevation: 10,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.1,
    shadowRadius: 18,
    borderWidth: 1,
    borderColor: '#E8EEF7',
  },
  cardAccentRow: {
    flexDirection: 'row',
    gap: 6,
    marginBottom: spacing.md,
  },
  cardAccentSeg: {
    height: 4,
    width: 24,
    borderRadius: 2,
  },
  cardHeader: {
    fontSize: 22,
    fontWeight: typography.fontWeights.bold,
    color: colors.text,
  },
  cardSubHeader: {
    fontSize: typography.fontSizes.xs,
    color: colors.textSecondary,
    marginTop: 4,
    marginBottom: spacing.lg,
    lineHeight: 18,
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
    borderRadius: 14,
    paddingVertical: 14,
    paddingHorizontal: spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    elevation: 5,
    shadowColor: colors.primary,
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 0.25,
    shadowRadius: 10,
  },
  signInDisabled: {
    opacity: 0.65,
  },
  signInText: {
    color: colors.white,
    fontSize: typography.fontSizes.md,
    fontWeight: typography.fontWeights.bold,
    letterSpacing: 0.3,
  },
  signInArrow: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  forgotLinkBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: spacing.lg,
    paddingVertical: 6,
  },
  forgotLinkText: {
    color: colors.primary,
    fontSize: typography.fontSizes.xs,
    fontWeight: typography.fontWeights.semiBold,
    marginLeft: 6,
  },
  securityNote: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: spacing.lg,
    paddingHorizontal: spacing.md,
  },
  securityText: {
    fontSize: 11,
    color: colors.textSecondary,
    marginLeft: 6,
    textAlign: 'center',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.xl,
  },
  recoveryModal: {
    backgroundColor: colors.white,
    borderRadius: 24,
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
