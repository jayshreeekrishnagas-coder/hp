import React from 'react';
import { View, Text, StyleSheet, ViewStyle } from 'react-native';
import { colors, typography, borderRadius } from '../theme';

interface BadgeProps {
  label: string;
  variant?: 'success' | 'pending' | 'error' | 'info' | 'default';
  size?: 'sm' | 'md';
  style?: ViewStyle;
}

export const Badge: React.FC<BadgeProps> = ({
  label,
  variant = 'default',
  size = 'md',
  style,
}) => {
  const getBadgeColors = () => {
    switch (variant) {
      case 'success':
        return { bg: '#F0FDF4', text: '#16A34A', border: '#DCFCE7' };
      case 'pending':
        return { bg: '#FEF3C7', text: '#D97706', border: '#FDE68A' };
      case 'error':
        return { bg: colors.lightRed, text: colors.secondary, border: '#FECACA' };
      case 'info':
        return { bg: colors.lightBlue, text: colors.primary, border: '#BFDBFE' };
      case 'default':
      default:
        return { bg: '#F1F5F9', text: colors.textSecondary, border: '#E2E8F0' };
    }
  };

  const c = getBadgeColors();

  return (
    <View
      style={[
        styles.badge,
        { backgroundColor: c.bg, borderColor: c.border },
        size === 'sm' ? styles.badgeSm : styles.badgeMd,
        style,
      ]}
    >
      <Text
        style={[
          styles.text,
          { color: c.text },
          size === 'sm' ? styles.textSm : styles.textMd,
        ]}
      >
        {label}
      </Text>
    </View>
  );
};

const styles = StyleSheet.create({
  badge: {
    borderRadius: borderRadius.full,
    alignSelf: 'flex-start',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
  },
  badgeSm: {
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  badgeMd: {
    paddingHorizontal: 12,
    paddingVertical: 4,
  },
  text: {
    fontWeight: typography.fontWeights.bold,
  },
  textSm: {
    fontSize: 10,
  },
  textMd: {
    fontSize: typography.fontSizes.xs,
  },
});
