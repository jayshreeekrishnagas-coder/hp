import React, { useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  Image,
  StatusBar,
  useWindowDimensions,
  NativeScrollEvent,
  NativeSyntheticEvent,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { colors, typography, spacing, borderRadius } from '../theme';

interface WelcomeScreenProps {
  navigation: any;
}

interface SlideItem {
  id: string;
  tag: string;
  title: string;
  subtitle: string;
  highlights: string[];
  accentColor: string;
  icon: keyof typeof Ionicons.glyphMap;
  secondaryIcon: keyof typeof Ionicons.glyphMap;
  showLogo?: boolean;
}

const SLIDES: SlideItem[] = [
  {
    id: 'welcome-agency',
    tag: 'HP GAS AUTHORIZED PORTAL',
    title: 'Shree Krishna\nHP Gas Agency',
    subtitle:
      'Complete digital command center for PMUY Ujjwala & Domestic LPG consumers—built for speed, clarity, and daily operations.',
    highlights: ['6,100+ Consumers', 'LPG ID & Consumer No.', 'Instant Lookup'],
    accentColor: colors.secondary,
    icon: 'flame',
    secondaryIcon: 'people',
    showLogo: true,
  },
  {
    id: 'welcome-kyc',
    tag: 'EKYC & DIGITAL VAULT',
    title: 'Smart eKYC &\nDocument Vault',
    subtitle:
      'Track eKYC completion, Aadhaar/Bank verification, and upload auto-compressed customer documents securely to the cloud.',
    highlights: ['eKYC Status', 'Aadhaar & PFMS', 'Cloud Backup'],
    accentColor: colors.primaryLight,
    icon: 'shield-checkmark',
    secondaryIcon: 'document-text',
  },
  {
    id: 'welcome-reports',
    tag: 'DELIVERY & REPORTS',
    title: 'Area Tracking &\nExcel Exports',
    subtitle:
      'Filter customers by delivery area, consumer status, or KYC progress and download ready-to-share Excel sheets in one tap.',
    highlights: ['Delivery Area', 'Filtered Excel', '7-Day Login'],
    accentColor: '#16A34A',
    icon: 'stats-chart',
    secondaryIcon: 'download',
  },
];

export const WelcomeScreen: React.FC<WelcomeScreenProps> = ({ navigation }) => {
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const flatListRef = useRef<FlatList<SlideItem>>(null);
  const [currentIndex, setCurrentIndex] = useState(0);

  const isLastSlide = currentIndex === SLIDES.length - 1;

  const goToLogin = () => {
    navigation.navigate('Login');
  };

  const goToSlide = (index: number) => {
    const clamped = Math.max(0, Math.min(SLIDES.length - 1, index));
    setCurrentIndex(clamped);
    flatListRef.current?.scrollToOffset({ offset: clamped * width, animated: true });
  };

  const handleNext = () => {
    if (isLastSlide) {
      goToLogin();
    } else {
      goToSlide(currentIndex + 1);
    }
  };

  const handleMomentumScrollEnd = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const offsetX = e.nativeEvent.contentOffset.x;
    const nextIdx = Math.round(offsetX / Math.max(1, width));
    if (nextIdx >= 0 && nextIdx < SLIDES.length) {
      setCurrentIndex(nextIdx);
    }
  };

  const renderSlide = ({ item }: { item: SlideItem }) => (
    <View style={[styles.slide, { width }]}>
      {/* Visual Hero Card */}
      <View style={styles.heroCard}>
        <View style={[styles.heroGlowRing, { borderColor: `${item.accentColor}25` }]}>
          <View style={[styles.heroInnerCircle, { borderColor: item.accentColor }]}>
            {item.showLogo ? (
              <Image
                source={require('../../assets/logo.png')}
                style={styles.heroLogo}
                resizeMode="contain"
              />
            ) : (
              <Ionicons name={item.icon} size={58} color={colors.primary} />
            )}
          </View>
          <View style={[styles.floatingCornerBadge, { backgroundColor: item.accentColor }]}>
            <Ionicons name={item.secondaryIcon} size={18} color={colors.white} />
          </View>
        </View>

        <View style={styles.tagPill}>
          <View style={[styles.tagDot, { backgroundColor: item.accentColor }]} />
          <Text style={styles.tagText}>{item.tag}</Text>
        </View>

        <Text style={styles.slideTitle}>{item.title}</Text>
        <Text style={styles.slideSubtitle}>{item.subtitle}</Text>

        <View style={styles.chipsWrap}>
          {item.highlights.map((chip) => (
            <View key={chip} style={styles.featureChip}>
              <Ionicons name="checkmark-circle" size={14} color={item.accentColor} />
              <Text style={styles.featureChipText}>{chip}</Text>
            </View>
          ))}
        </View>
      </View>
    </View>
  );

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#0B1F4D" />

      {/* Layered HP Navy Background Accents */}
      <View style={styles.bgTopBanner}>
        <View style={styles.bgCircleOne} />
        <View style={styles.bgCircleTwo} />
        <View style={styles.bgRedStripe} />
      </View>

      {/* Top Navigation Bar */}
      <View style={[styles.topBar, { paddingTop: Math.max(insets.top + 8, 20) }]}>
        <View style={styles.brandMiniRow}>
          <View style={styles.miniLogoBox}>
            <Image
              source={require('../../assets/logo.png')}
              style={styles.miniLogo}
              resizeMode="contain"
            />
          </View>
          <View>
            <Text style={styles.brandMiniTitle}>HP GAS</Text>
            <Text style={styles.brandMiniSub}>Umarkhali Agency</Text>
          </View>
        </View>

        <TouchableOpacity
          activeOpacity={0.7}
          onPress={goToLogin}
          style={styles.skipBtn}
        >
          <Text style={styles.skipText}>Skip</Text>
          <Ionicons name="chevron-forward" size={14} color="#DBEAFE" />
        </TouchableOpacity>
      </View>

      {/* Swipeable Onboarding Slides */}
      <FlatList
        ref={flatListRef}
        data={SLIDES}
        keyExtractor={(item) => item.id}
        renderItem={renderSlide}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        bounces={false}
        onMomentumScrollEnd={handleMomentumScrollEnd}
        getItemLayout={(_, index) => ({
          length: width,
          offset: width * index,
          index,
        })}
        style={styles.slider}
      />

      {/* Bottom Dots + CTA Footer */}
      <View
        style={[
          styles.footer,
          { paddingBottom: Math.max(insets.bottom + 16, 28) },
        ]}
      >
        <View style={styles.dotsRow}>
          {SLIDES.map((s, idx) => {
            const active = idx === currentIndex;
            return (
              <TouchableOpacity
                key={s.id}
                onPress={() => goToSlide(idx)}
                style={[styles.dot, active ? styles.dotActive : styles.dotInactive]}
              />
            );
          })}
        </View>

        <TouchableOpacity
          activeOpacity={0.85}
          onPress={handleNext}
          style={[styles.primaryCta, isLastSlide && styles.primaryCtaFinal]}
        >
          <Text style={styles.primaryCtaText}>
            {isLastSlide ? 'Get Started • Owner Login' : 'Continue'}
          </Text>
          <View style={styles.ctaArrowCircle}>
            <Ionicons
              name={isLastSlide ? 'log-in-outline' : 'arrow-forward'}
              size={18}
              color={colors.primary}
            />
          </View>
        </TouchableOpacity>

        <TouchableOpacity activeOpacity={0.7} onPress={goToLogin} style={styles.alreadyAccountBtn}>
          <Text style={styles.alreadyAccountText}>
            Already authorized? <Text style={styles.alreadyAccountLink}>Sign In</Text>
          </Text>
        </TouchableOpacity>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F4F7FB',
  },
  bgTopBanner: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: '44%',
    backgroundColor: '#0F2A66',
    borderBottomLeftRadius: 36,
    borderBottomRightRadius: 36,
    overflow: 'hidden',
  },
  bgCircleOne: {
    position: 'absolute',
    top: -60,
    right: -40,
    width: 210,
    height: 210,
    borderRadius: 105,
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
  },
  bgCircleTwo: {
    position: 'absolute',
    bottom: -50,
    left: -50,
    width: 170,
    height: 170,
    borderRadius: 85,
    backgroundColor: 'rgba(201, 40, 42, 0.16)',
  },
  bgRedStripe: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: 5,
    backgroundColor: colors.secondary,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.sm,
  },
  brandMiniRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  miniLogoBox: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: colors.white,
    padding: 4,
    marginRight: spacing.sm,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: colors.secondary,
  },
  miniLogo: {
    width: '100%',
    height: '100%',
  },
  brandMiniTitle: {
    color: colors.white,
    fontSize: typography.fontSizes.sm,
    fontWeight: typography.fontWeights.bold,
    letterSpacing: 0.8,
  },
  brandMiniSub: {
    color: '#BFDBFE',
    fontSize: 11,
    fontWeight: typography.fontWeights.medium,
  },
  skipBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: borderRadius.full,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.2)',
  },
  skipText: {
    color: colors.white,
    fontSize: typography.fontSizes.xs,
    fontWeight: typography.fontWeights.semiBold,
    marginRight: 2,
  },
  slider: {
    flex: 1,
  },
  slide: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  heroCard: {
    backgroundColor: colors.white,
    borderRadius: 28,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.xl,
    alignItems: 'center',
    elevation: 10,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.12,
    shadowRadius: 20,
    borderWidth: 1,
    borderColor: '#E8EEF7',
  },
  heroGlowRing: {
    width: 146,
    height: 146,
    borderRadius: 73,
    borderWidth: 8,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F8FAFF',
    marginBottom: spacing.lg,
    position: 'relative',
  },
  heroInnerCircle: {
    width: 116,
    height: 116,
    borderRadius: 58,
    backgroundColor: colors.white,
    borderWidth: 2.5,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 10,
    elevation: 4,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    overflow: 'hidden',
  },
  heroLogo: {
    width: '100%',
    height: '100%',
  },
  floatingCornerBadge: {
    position: 'absolute',
    bottom: 2,
    right: 2,
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 3,
    borderColor: colors.white,
    elevation: 4,
  },
  tagPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#EFF6FF',
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: borderRadius.full,
    marginBottom: spacing.md,
  },
  tagDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    marginRight: 6,
  },
  tagText: {
    color: colors.primary,
    fontSize: 11,
    fontWeight: typography.fontWeights.bold,
    letterSpacing: 0.7,
  },
  slideTitle: {
    fontSize: 25,
    fontWeight: typography.fontWeights.bold,
    color: '#0F172A',
    textAlign: 'center',
    lineHeight: 32,
    marginBottom: spacing.sm,
  },
  slideSubtitle: {
    fontSize: typography.fontSizes.sm,
    color: colors.textSecondary,
    textAlign: 'center',
    lineHeight: 21,
    marginBottom: spacing.lg,
  },
  chipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 8,
  },
  featureChip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: borderRadius.full,
  },
  featureChipText: {
    fontSize: 11,
    fontWeight: typography.fontWeights.semiBold,
    color: '#334155',
    marginLeft: 5,
  },
  footer: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.xs,
  },
  dotsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.md,
  },
  dot: {
    height: 8,
    borderRadius: 4,
    marginHorizontal: 4,
  },
  dotActive: {
    width: 28,
    backgroundColor: colors.secondary,
  },
  dotInactive: {
    width: 8,
    backgroundColor: '#CBD5E1',
  },
  primaryCta: {
    backgroundColor: colors.primary,
    borderRadius: 16,
    paddingVertical: 14,
    paddingHorizontal: spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    elevation: 6,
    shadowColor: colors.primary,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.28,
    shadowRadius: 12,
  },
  primaryCtaFinal: {
    backgroundColor: '#0F2A66',
  },
  primaryCtaText: {
    color: colors.white,
    fontSize: typography.fontSizes.md,
    fontWeight: typography.fontWeights.bold,
    letterSpacing: 0.3,
  },
  ctaArrowCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  alreadyAccountBtn: {
    alignItems: 'center',
    marginTop: spacing.md,
    paddingVertical: 4,
  },
  alreadyAccountText: {
    fontSize: typography.fontSizes.xs,
    color: colors.textSecondary,
  },
  alreadyAccountLink: {
    color: colors.secondary,
    fontWeight: typography.fontWeights.bold,
  },
});
