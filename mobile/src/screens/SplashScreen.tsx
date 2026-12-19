import React, { useEffect } from 'react';
import { View, Text, StyleSheet, StatusBar, Image } from 'react-native';
import { colors, typography, spacing, borderRadius } from '../theme';
import { useAuthStore } from '../store/useAuthStore';

interface SplashScreenProps {
  navigation: any;
}

export const SplashScreen: React.FC<SplashScreenProps> = ({ navigation }) => {
  const { checkSession } = useAuthStore();

  useEffect(() => {
    const init = async () => {
      // Show branding for 1.2s then check session
      await new Promise((res) => setTimeout(res, 1200));
      const hasValidSession = await checkSession();
      if (hasValidSession) {
        navigation.replace('MainTabs');
      } else {
        navigation.replace('Welcome');
      }
    };

    init();
  }, [checkSession, navigation]);

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor={colors.primaryDark} />
      
      {/* Brand Logo Container */}
      <View style={styles.logoCircle}>
        <Image
          source={require('../../assets/logo.png')}
          style={styles.logoImage}
          resizeMode="contain"
        />
      </View>

      <Text style={styles.agencyName}>Shree Krishna Gas Agency</Text>
      <Text style={styles.subtitle}>Digital Management System</Text>
      
      <View style={styles.badge}>
        <View style={styles.redDot} />
        <Text style={styles.badgeText}>Authorized LPG Distributor</Text>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.primary, // Royal Navy Blue
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xl,
  },
  logoCircle: {
    width: 140,
    height: 140,
    borderRadius: 70,
    backgroundColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.lg,
    elevation: 10,
    shadowColor: colors.shadow,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 10,
    borderWidth: 3,
    borderColor: colors.secondary, // Brand Red Accent border
    overflow: 'hidden',
    padding: 10,
  },
  logoImage: {
    width: '100%',
    height: '100%',
  },
  agencyName: {
    fontSize: typography.fontSizes.xxl,
    fontWeight: typography.fontWeights.bold,
    color: colors.white,
    textAlign: 'center',
    letterSpacing: 0.3,
    marginBottom: spacing.xs,
  },
  subtitle: {
    fontSize: typography.fontSizes.md,
    color: '#BFDBFE',
    textAlign: 'center',
    marginBottom: spacing.xl,
    fontWeight: typography.fontWeights.medium,
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
    paddingHorizontal: spacing.base,
    paddingVertical: spacing.sm,
    borderRadius: borderRadius.full,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.25)',
  },
  redDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.secondary, // Vibrant Red indicator
    marginRight: 8,
  },
  badgeText: {
    color: colors.white,
    fontSize: typography.fontSizes.xs,
    fontWeight: typography.fontWeights.semiBold,
    letterSpacing: 0.5,
  },
});
