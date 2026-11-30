import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { colors, typography, spacing, borderRadius } from '../theme';

interface DocumentStatusIndicatorProps {
  requiredCount: number;
  uploadedRequiredCount: number;
  completionPercentage: number;
  isComplete: boolean;
}

export const DocumentStatusIndicator: React.FC<DocumentStatusIndicatorProps> = ({
  requiredCount,
  uploadedRequiredCount,
  completionPercentage,
  isComplete,
}) => {
  return (
    <View style={styles.container}>
      <View style={styles.textRow}>
        <Text style={styles.label}>
          {isComplete ? 'All Documents Verified' : 'KYC Documents Incomplete'}
        </Text>
        <Text style={[styles.percentage, isComplete ? styles.completeText : styles.pendingText]}>
          {completionPercentage}% ({uploadedRequiredCount}/{requiredCount})
        </Text>
      </View>
      <View style={styles.progressBarBackground}>
        <View
          style={[
            styles.progressBarFill,
            { width: `${Math.min(100, Math.max(0, completionPercentage))}%` },
            isComplete ? styles.completeFill : styles.pendingFill,
          ]}
        />
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    marginVertical: spacing.xs,
  },
  textRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  label: {
    fontSize: typography.fontSizes.xs,
    color: colors.textSecondary,
    fontWeight: typography.fontWeights.medium,
  },
  percentage: {
    fontSize: typography.fontSizes.xs,
    fontWeight: typography.fontWeights.bold,
  },
  completeText: {
    color: colors.success,
  },
  pendingText: {
    color: colors.secondary, // Red accent for pending KYC
  },
  progressBarBackground: {
    height: 6,
    backgroundColor: '#E2E8F0',
    borderRadius: borderRadius.full,
    overflow: 'hidden',
  },
  progressBarFill: {
    height: '100%',
    borderRadius: borderRadius.full,
  },
  completeFill: {
    backgroundColor: colors.primary, // Royal Blue on complete
  },
  pendingFill: {
    backgroundColor: colors.secondary, // Flame Red on pending
  },
});
