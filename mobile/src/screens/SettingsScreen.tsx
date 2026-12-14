import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Modal,
  Image,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, typography, spacing, borderRadius } from '../theme';
import { Header, Card, Button, Input, ConfirmationDialog } from '../components';
import { useAuthStore } from '../store/useAuthStore';
import { apiClient } from '../services/api';
import { getErrorMessage } from '../utils/errorHelper';
import { showAlert } from '../utils/alertHelper';

interface SettingsScreenProps {
  navigation: any;
}

export const SettingsScreen: React.FC<SettingsScreenProps> = ({ navigation }) => {
  const { owner, logout } = useAuthStore();
  const [logoutDialogVisible, setLogoutDialogVisible] = useState(false);

  // Change Password Modal
  const [passwordModalVisible, setPasswordModalVisible] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [changingPassword, setChangingPassword] = useState(false);

  const handleChangePassword = async () => {
    if (!currentPassword.trim()) {
      showAlert('Required Field', 'Please enter your current password.');
      return;
    }
    if (!newPassword.trim()) {
      showAlert('Required Field', 'Please enter your new password.');
      return;
    }
    if (newPassword.length < 6) {
      showAlert('Password Length', 'New password must be at least 6 characters.');
      return;
    }
    if (!confirmPassword.trim()) {
      showAlert('Required Field', 'Please confirm your new password.');
      return;
    }
    if (newPassword !== confirmPassword) {
      showAlert('Password Mismatch', 'New password and confirmation password do not match.');
      return;
    }

    try {
      setChangingPassword(true);
      const res = await apiClient.post('/auth/change-password', {
        currentPassword,
        newPassword,
      });

      if (res.data.success) {
        setPasswordModalVisible(false);
        setCurrentPassword('');
        setNewPassword('');
        setConfirmPassword('');
        showAlert('Password Updated', 'Your owner password has been changed successfully.');
      }
    } catch (err: any) {
      showAlert('Password Change Failed', getErrorMessage(err, 'Failed to change password.'));
    } finally {
      setChangingPassword(false);
    }
  };

  const handleLogout = async () => {
    setLogoutDialogVisible(false);
    await logout();
    navigation.replace('Login');
  };

  return (
    <View style={styles.container}>
      <Header title="Settings" subtitle="Agency Administration" />

      <ScrollView contentContainerStyle={styles.scrollContent}>
        {/* Owner Account Card */}
        <Card style={styles.card}>
          <View style={styles.ownerRow}>
            <View style={styles.ownerAvatar}>
              <Ionicons name="person" size={28} color={colors.primary} />
            </View>
            <View style={{ flex: 1, marginLeft: spacing.md }}>
              <Text style={styles.ownerName}>{owner?.name || 'Agency Owner'}</Text>
              <Text style={styles.ownerPhone}>Mobile: {owner?.mobile || '9876543210'}</Text>
              <View style={styles.roleTag}>
                <View style={styles.roleDot} />
                <Text style={styles.ownerRole}>Authorized Administrator</Text>
              </View>
            </View>
          </View>

          <Button
            title="Change Owner Password"
            variant="outline"
            size="md"
            icon={<Ionicons name="key-outline" size={16} color={colors.primary} />}
            onPress={() => setPasswordModalVisible(true)}
            style={{ marginTop: spacing.md }}
          />
        </Card>

        {/* Agency Information Card with Real Logo */}
        <Card style={styles.card}>
          <View style={styles.agencyHeaderRow}>
            <View style={styles.agencyLogoBox}>
              <Image
                source={require('../../assets/logo.png')}
                style={styles.agencyLogoImg}
                resizeMode="contain"
              />
            </View>
            <View style={{ flex: 1, marginLeft: spacing.md }}>
              <Text style={styles.sectionHeading}>Shree Krishna Gas Agency</Text>
              <Text style={styles.agencySub}>Official LPG Distributor</Text>
            </View>
          </View>

          <View style={styles.infoRow}>
            <Text style={styles.infoKey}>LPG Distributor Role</Text>
            <Text style={styles.infoVal}>Domestic & Commercial</Text>
          </View>
          <View style={styles.infoRow}>
            <Text style={styles.infoKey}>Regional Hub</Text>
            <Text style={styles.infoVal}>Madhya Pradesh (ap-south-1)</Text>
          </View>
          <View style={styles.infoRow}>
            <Text style={styles.infoKey}>Document Vault</Text>
            <Text style={styles.infoVal}>AWS S3 Encrypted (Mumbai)</Text>
          </View>
          <View style={styles.infoRow}>
            <Text style={styles.infoKey}>Database</Text>
            <Text style={styles.infoVal}>MongoDB Atlas (M0+ Cluster)</Text>
          </View>
        </Card>

        {/* Management Tools */}
        <Card style={styles.card}>
          <Text style={styles.sectionHeading}>Management Tools</Text>

          <TouchableOpacity
            style={styles.toolItem}
            onPress={() => navigation.navigate('ExcelImport')}
          >
            <View style={[styles.toolIcon, { backgroundColor: '#FEE2E2' }]}>
              <Ionicons name="cloud-upload" size={20} color={colors.secondary} />
            </View>
            <View style={{ flex: 1, marginLeft: spacing.sm }}>
              <Text style={styles.toolTitle}>Import Customers from Excel</Text>
              <Text style={styles.toolSub}>Upload .xlsx file with column mapping</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={colors.textSecondary} />
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.toolItem}
            onPress={() => navigation.navigate('DocumentsTab')}
          >
            <View style={styles.toolIcon}>
              <Ionicons name="folder-open" size={20} color={colors.primary} />
            </View>
            <View style={{ flex: 1, marginLeft: spacing.sm }}>
              <Text style={styles.toolTitle}>All Documents Vault</Text>
              <Text style={styles.toolSub}>View all customer documents across agency</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={colors.textSecondary} />
          </TouchableOpacity>
        </Card>

        {/* Database Backup & System Info */}
        <Card style={styles.card}>
          <Text style={styles.sectionHeading}>Backup & Reliability</Text>
          <Text style={styles.backupText}>
            Automated MongoDB Atlas snapshots are configured daily. S3 documents use server-side
            encryption (AES-256) and bucket versioning. To restore from a backup, use the provided
            backend CLI restore script.
          </Text>
          <View style={styles.versionRow}>
            <Text style={styles.versionLabel}>Application Version</Text>
            <Text style={styles.versionNumber}>v1.0.0 (Production Release)</Text>
          </View>
        </Card>

        {/* Logout Button */}
        <Button
          title="Sign Out / Logout"
          variant="danger"
          size="lg"
          icon={<Ionicons name="log-out-outline" size={18} color={colors.white} />}
          onPress={() => setLogoutDialogVisible(true)}
          style={styles.logoutBtn}
        />
      </ScrollView>

      {/* Change Password Modal */}
      <Modal visible={passwordModalVisible} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalBox}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Change Owner Password</Text>
              <TouchableOpacity onPress={() => setPasswordModalVisible(false)}>
                <Ionicons name="close" size={24} color={colors.text} />
              </TouchableOpacity>
            </View>

            <Input
              label="Current Password"
              placeholder="Enter your current password"
              isPassword
              value={currentPassword}
              onChangeText={setCurrentPassword}
            />

            <Input
              label="New Password"
              placeholder="Enter new password (min. 6 chars)"
              isPassword
              value={newPassword}
              onChangeText={setNewPassword}
            />

            <Input
              label="Confirm New Password"
              placeholder="Re-enter new password"
              isPassword
              value={confirmPassword}
              onChangeText={setConfirmPassword}
            />

            <View style={styles.modalButtonRow}>
              <Button
                title="Cancel"
                variant="secondary"
                size="md"
                onPress={() => setPasswordModalVisible(false)}
                style={{ flex: 1, marginRight: spacing.sm }}
              />
              <Button
                title="Update Password"
                variant="primary"
                size="md"
                loading={changingPassword}
                onPress={handleChangePassword}
                style={{ flex: 1 }}
              />
            </View>
          </View>
        </View>
      </Modal>

      {/* Logout Confirmation Dialog */}
      <ConfirmationDialog
        visible={logoutDialogVisible}
        title="Sign Out"
        message="Are you sure you want to log out of Shree Krishna Gas Agency management system?"
        confirmText="Logout"
        isDestructive
        onConfirm={handleLogout}
        onCancel={() => setLogoutDialogVisible(false)}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  scrollContent: {
    padding: spacing.base,
    paddingBottom: 110, // Safe padding preventing navbar cut-off
  },
  card: {
    padding: spacing.base,
    marginBottom: spacing.md,
  },
  ownerRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  ownerAvatar: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: colors.lightBlue,
    borderWidth: 1.5,
    borderColor: '#BFDBFE',
    alignItems: 'center',
    justifyContent: 'center',
  },
  ownerName: {
    fontSize: typography.fontSizes.md,
    fontWeight: typography.fontWeights.bold,
    color: colors.text,
  },
  ownerPhone: {
    fontSize: typography.fontSizes.xs,
    color: colors.textSecondary,
    marginTop: 2,
  },
  roleTag: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 2,
  },
  roleDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.secondary,
    marginRight: 6,
  },
  ownerRole: {
    fontSize: 11,
    color: colors.primary,
    fontWeight: typography.fontWeights.bold,
  },
  agencyHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.md,
    paddingBottom: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderLight,
  },
  agencyLogoBox: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: colors.white,
    borderWidth: 1.5,
    borderColor: colors.secondary,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 3,
  },
  agencyLogoImg: {
    width: '100%',
    height: '100%',
  },
  sectionHeading: {
    fontSize: typography.fontSizes.sm,
    fontWeight: typography.fontWeights.bold,
    color: colors.text,
  },
  agencySub: {
    fontSize: typography.fontSizes.xs,
    color: colors.textSecondary,
    marginTop: 1,
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderLight,
  },
  infoKey: {
    fontSize: typography.fontSizes.xs,
    color: colors.textSecondary,
  },
  infoVal: {
    fontSize: typography.fontSizes.xs,
    fontWeight: typography.fontWeights.bold,
    color: colors.text,
  },
  toolItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderLight,
  },
  toolIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.lightBlue,
    alignItems: 'center',
    justifyContent: 'center',
  },
  toolTitle: {
    fontSize: typography.fontSizes.xs,
    fontWeight: typography.fontWeights.bold,
    color: colors.text,
  },
  toolSub: {
    fontSize: 10,
    color: colors.textSecondary,
    marginTop: 1,
  },
  backupText: {
    fontSize: typography.fontSizes.xs,
    color: colors.textSecondary,
    lineHeight: 18,
    marginBottom: spacing.sm,
  },
  versionRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingTop: spacing.xs,
  },
  versionLabel: {
    fontSize: 11,
    color: colors.textMuted,
  },
  versionNumber: {
    fontSize: 11,
    fontWeight: typography.fontWeights.bold,
    color: colors.primary,
  },
  logoutBtn: {
    marginTop: spacing.sm,
    backgroundColor: colors.secondary, // Red sign out
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.xl,
  },
  modalBox: {
    backgroundColor: colors.white,
    borderRadius: borderRadius.lg,
    padding: spacing.xl,
    width: '100%',
    maxWidth: 380,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  modalTitle: {
    fontSize: typography.fontSizes.md,
    fontWeight: typography.fontWeights.bold,
    color: colors.text,
  },
  modalButtonRow: {
    flexDirection: 'row',
    marginTop: spacing.md,
  },
});
