import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  RefreshControl,
  TouchableOpacity,
  Modal,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { colors, typography, spacing, borderRadius } from '../theme';
import { Card, Badge, Header, LoadingSpinner, Input, Button } from '../components';
import { DashboardService, DashboardStats, ActivityItem } from '../services/dashboard.service';
import { CustomerService } from '../services/customer.service';
import { useAuthStore } from '../store/useAuthStore';
import { getErrorMessage } from '../utils/errorHelper';
import { showAlert } from '../utils/alertHelper';

interface DashboardScreenProps {
  navigation: any;
}

export const DashboardScreen: React.FC<DashboardScreenProps> = ({ navigation }) => {
  const { owner } = useAuthStore();
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [recentActivity, setRecentActivity] = useState<ActivityItem[]>([]);
  const [recentCustomers, setRecentCustomers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [fetchError, setFetchError] = useState<string | null>(null);

  // Export Excel Modal & Filters
  const [exportModalVisible, setExportModalVisible] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [expSearch, setExpSearch] = useState('');
  const [expStatus, setExpStatus] = useState('All');
  const [expKycStatus, setExpKycStatus] = useState('All');
  const [expConnType, setExpConnType] = useState('All');
  const [expConnStatus, setExpConnStatus] = useState('All');
  const [expGender, setExpGender] = useState('All');
  const [expVillage, setExpVillage] = useState('');
  const [expDistrict, setExpDistrict] = useState('');
  const [expFromDate, setExpFromDate] = useState('');
  const [expToDate, setExpToDate] = useState('');

  const resetExportFilters = () => {
    setExpSearch('');
    setExpStatus('All');
    setExpKycStatus('All');
    setExpConnType('All');
    setExpConnStatus('All');
    setExpGender('All');
    setExpVillage('');
    setExpDistrict('');
    setExpFromDate('');
    setExpToDate('');
  };

  const handleExportExcel = async () => {
    try {
      setExporting(true);
      await CustomerService.exportCustomersExcel({
        search: expSearch,
        status: expStatus,
        kycStatus: expKycStatus,
        connectionType: expConnType,
        connectionStatus: expConnStatus,
        gender: expGender,
        villageCity: expVillage,
        district: expDistrict,
        fromDate: expFromDate,
        toDate: expToDate,
      });
      setExportModalVisible(false);
      showAlert('Export Ready', 'Customer records Excel (.xlsx) downloaded successfully.');
    } catch (err: any) {
      showAlert('Export Failed', getErrorMessage(err, 'Failed to export customers to Excel.'));
    } finally {
      setExporting(false);
    }
  };

  const fetchDashboardData = useCallback(async () => {
    try {
      setFetchError(null);
      const res = await DashboardService.getStats();
      if (res.success) {
        setStats(res.stats);
        setRecentActivity(res.recentActivity || []);
        setRecentCustomers(res.recentCustomers || []);
      }
    } catch (err: any) {
      const msg = getErrorMessage(err, 'Failed to fetch dashboard data.');
      console.warn('[Dashboard] Fetch error:', msg);
      setFetchError(msg);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      fetchDashboardData();
    }, [fetchDashboardData])
  );

  const onRefresh = () => {
    setRefreshing(true);
    fetchDashboardData();
  };

  const getActionIcon = (action: string) => {
    if (action.includes('CUSTOMER_CREATED')) return 'person-add';
    if (action.includes('DOCUMENT_UPLOADED')) return 'document-attach';
    if (action.includes('DOCUMENT_REPLACED')) return 'swap-horizontal';
    if (action.includes('EXCEL_IMPORT')) return 'cloud-upload';
    if (action.includes('LOGIN')) return 'log-in';
    return 'flash';
  };

  return (
    <View style={styles.container}>
      <Header
        title="Shree Krishna Gas Agency"
        subtitle={`Welcome, ${owner?.name || 'Owner'}`}
        rightAction={
          <TouchableOpacity
            style={styles.headerActionBtn}
            onPress={() => navigation.navigate('Search')}
          >
            <Ionicons name="search" size={20} color={colors.white} />
          </TouchableOpacity>
        }
      />

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            colors={[colors.primary, colors.secondary]}
          />
        }
      >
        {Boolean(fetchError) && (
          <View style={styles.errorBanner}>
            <Ionicons name="alert-circle" size={20} color={colors.error} />
            <Text style={styles.errorBannerText}>{fetchError}</Text>
            <TouchableOpacity onPress={onRefresh} style={styles.retryBtn}>
              <Text style={styles.retryBtnText}>Retry</Text>
            </TouchableOpacity>
          </View>
        )}

        {loading && !refreshing ? (
          <LoadingSpinner message="Loading live agency statistics..." />
        ) : (
          <>
            {/* Quick Actions Bar */}
            <Text style={styles.sectionTitle}>Quick Actions</Text>
            <View style={styles.quickActionsGrid}>
              <TouchableOpacity
                style={styles.actionCard}
                activeOpacity={0.8}
                onPress={() => navigation.navigate('AddCustomer')}
              >
                <View style={[styles.actionIconBox, { backgroundColor: '#FEE2E2' }]}>
                  <Ionicons name="person-add" size={24} color={colors.secondary} />
                </View>
                <Text style={styles.actionText}>Add Customer</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.actionCard}
                activeOpacity={0.8}
                onPress={() => navigation.navigate('Search')}
              >
                <View style={[styles.actionIconBox, { backgroundColor: '#EFF6FF' }]}>
                  <Ionicons name="search" size={24} color={colors.primary} />
                </View>
                <Text style={styles.actionText}>Search</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.actionCard}
                activeOpacity={0.8}
                onPress={() => navigation.navigate('CustomersTab')}
              >
                <View style={[styles.actionIconBox, { backgroundColor: '#EEF2FF' }]}>
                  <Ionicons name="people" size={24} color="#4338CA" />
                </View>
                <Text style={styles.actionText}>All Customers</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.actionCard}
                activeOpacity={0.8}
                onPress={() => setExportModalVisible(true)}
              >
                <View style={[styles.actionIconBox, { backgroundColor: '#DCFCE7' }]}>
                  <Ionicons name="download" size={24} color="#15803D" />
                </View>
                <Text style={styles.actionText}>Export Excel</Text>
              </TouchableOpacity>
            </View>

            {/* Live Metrics Grid */}
            <Text style={styles.sectionTitle}>Agency Statistics</Text>
            <View style={styles.metricsGrid}>
              <Card style={styles.metricCard}>
                <View style={styles.metricHeader}>
                  <Text style={styles.metricLabel}>Total Customers</Text>
                  <Ionicons name="people-circle" size={22} color={colors.primary} />
                </View>
                <Text style={[styles.metricValue, { color: colors.primary }]}>
                  {stats?.totalCustomers ?? 0}
                </Text>
                <Text style={styles.metricHint}>Registered in Agency</Text>
              </Card>

              <Card style={styles.metricCard}>
                <View style={styles.metricHeader}>
                  <Text style={styles.metricLabel}>Added This Month</Text>
                  <Ionicons name="calendar" size={22} color="#2563EB" />
                </View>
                <Text style={[styles.metricValue, { color: '#2563EB' }]}>
                  {stats?.addedThisMonth ?? 0}
                </Text>
                <Text style={styles.metricHint}>Current billing cycle</Text>
              </Card>

              <Card style={styles.metricCard}>
                <View style={styles.metricHeader}>
                  <Text style={styles.metricLabel}>KYC Completed</Text>
                  <Ionicons name="checkmark-done-circle" size={22} color={colors.success} />
                </View>
                <Text style={[styles.metricValue, { color: colors.success }]}>
                  {stats?.completeCustomerProfiles ?? 0}
                </Text>
                <Text style={styles.metricHint}>All required docs verified</Text>
              </Card>

              <Card style={styles.metricCard}>
                <View style={styles.metricHeader}>
                  <Text style={styles.metricLabel}>Pending KYC Docs</Text>
                  <Ionicons name="alert-circle" size={22} color={colors.secondary} />
                </View>
                <Text style={[styles.metricValue, { color: colors.secondary }]}>
                  {stats?.pendingDocumentsCount ?? 0}
                </Text>
                <Text style={styles.metricHint}>Requires follow-up</Text>
              </Card>
            </View>

            {/* Total Documents Card */}
            <Card style={styles.docOverviewCard}>
              <View style={styles.docOverviewRow}>
                <View style={styles.docIconBox}>
                  <Ionicons name="shield-checkmark" size={28} color={colors.primary} />
                </View>
                <View style={{ flex: 1, marginLeft: spacing.md }}>
                  <Text style={styles.docOverviewTitle}>
                    {stats?.totalUploadedDocuments ?? 0} Verified Documents
                  </Text>
                  <Text style={styles.docOverviewSub}>
                    Secure agency vault for Aadhaar, KYC & gas connection documents
                  </Text>
                </View>
                <TouchableOpacity
                  style={styles.viewDocsBtn}
                  onPress={() => navigation.navigate('DocumentsTab')}
                >
                  <Text style={styles.viewDocsText}>Vault</Text>
                  <Ionicons name="chevron-forward" size={16} color={colors.primary} />
                </TouchableOpacity>
              </View>
            </Card>

            {/* Recently Added Customers */}
            <View style={styles.sectionHeaderRow}>
              <Text style={styles.sectionTitle}>Recently Added Customers</Text>
              <TouchableOpacity onPress={() => navigation.navigate('CustomersTab')}>
                <Text style={styles.viewAllText}>View All</Text>
              </TouchableOpacity>
            </View>

            {recentCustomers.length === 0 ? (
              <Card style={styles.emptyCard}>
                <Text style={styles.emptyText}>No customer records yet.</Text>
              </Card>
            ) : (
              recentCustomers.map((cust) => (
                <TouchableOpacity
                  key={cust._id || cust.customerId}
                  activeOpacity={0.8}
                  onPress={() =>
                    navigation.navigate('CustomerProfile', { customerId: cust.customerId })
                  }
                >
                  <Card style={styles.customerCard}>
                    <View style={styles.customerCardRow}>
                      <View style={styles.avatarCircle}>
                        <Text style={styles.avatarInitial}>
                          {cust.fullName ? cust.fullName[0].toUpperCase() : 'C'}
                        </Text>
                      </View>
                      <View style={{ flex: 1, marginLeft: spacing.md }}>
                        <Text style={styles.customerName}>{cust.fullName}</Text>
                        <Text style={styles.customerMeta}>
                          {cust.customerId} • LPG: {cust.gasConnectionDetails?.connectionNumber}
                        </Text>
                        <Text style={styles.customerMobile}>Mob: {cust.mobileNumber}</Text>
                      </View>
                      <Badge
                        label={cust.status || 'Active'}
                        variant={cust.status === 'Active' ? 'success' : 'pending'}
                        size="sm"
                      />
                    </View>
                  </Card>
                </TouchableOpacity>
              ))
            )}

            {/* Recent Activity Log */}
            <Text style={[styles.sectionTitle, { marginTop: spacing.md }]}>Recent Activity</Text>
            {recentActivity.length === 0 ? (
              <Card style={styles.emptyCard}>
                <Text style={styles.emptyText}>No recent actions recorded.</Text>
              </Card>
            ) : (
              <Card style={{ padding: spacing.sm }}>
                {recentActivity.map((act, index) => (
                  <View
                    key={act._id || index}
                    style={[
                      styles.activityItem,
                      index < recentActivity.length - 1 && styles.activityBorder,
                    ]}
                  >
                    <View style={styles.activityIcon}>
                      <Ionicons
                        name={getActionIcon(act.action) as any}
                        size={16}
                        color={colors.primary}
                      />
                    </View>
                    <View style={{ flex: 1, marginLeft: spacing.sm }}>
                      <Text style={styles.activityDesc}>{act.description}</Text>
                      <Text style={styles.activityTime}>
                        {new Date(act.timestamp).toLocaleString()}
                      </Text>
                    </View>
                  </View>
                ))}
              </Card>
            )}
          </>
        )}
      </ScrollView>

      {/* Export Customers Excel Modal with All Filters */}
      <Modal visible={exportModalVisible} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <View>
                <Text style={styles.modalTitle}>Export Customers to Excel</Text>
                <Text style={styles.modalSubtitle}>Apply any filters or leave as All to export full list</Text>
              </View>
              <TouchableOpacity onPress={() => !exporting && setExportModalVisible(false)}>
                <Ionicons name="close" size={24} color={colors.text} />
              </TouchableOpacity>
            </View>

            <ScrollView style={{ maxHeight: 430 }} showsVerticalScrollIndicator={false}>
              <Input
                label="Search (Name / ID / Mobile / LPG No.)"
                placeholder="Optional search keyword..."
                value={expSearch}
                onChangeText={setExpSearch}
              />

              <Text style={styles.filterLabel}>Account Status</Text>
              <View style={styles.chipRow}>
                {['All', 'Active', 'Pending KYC', 'Inactive'].map((opt) => (
                  <TouchableOpacity
                    key={opt}
                    style={[styles.chip, expStatus === opt && styles.chipActive]}
                    onPress={() => setExpStatus(opt)}
                  >
                    <Text style={[styles.chipText, expStatus === opt && styles.chipTextActive]}>
                      {opt}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              <Text style={styles.filterLabel}>KYC Document Status</Text>
              <View style={styles.chipRow}>
                {['All', 'Complete', 'Pending'].map((opt) => (
                  <TouchableOpacity
                    key={opt}
                    style={[styles.chip, expKycStatus === opt && styles.chipActive]}
                    onPress={() => setExpKycStatus(opt)}
                  >
                    <Text style={[styles.chipText, expKycStatus === opt && styles.chipTextActive]}>
                      {opt}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              <Text style={styles.filterLabel}>Gas Connection Type</Text>
              <View style={styles.chipRow}>
                {['All', 'Domestic 14.2kg', 'Commercial 19kg', 'Ujjwala PMUY', '5kg Domestic'].map((opt) => (
                  <TouchableOpacity
                    key={opt}
                    style={[styles.chip, expConnType === opt && styles.chipActive]}
                    onPress={() => setExpConnType(opt)}
                  >
                    <Text style={[styles.chipText, expConnType === opt && styles.chipTextActive]}>
                      {opt}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              <Text style={styles.filterLabel}>Connection Status</Text>
              <View style={styles.chipRow}>
                {['All', 'Active', 'Pending Verification', 'Suspended', 'Surrendered'].map((opt) => (
                  <TouchableOpacity
                    key={opt}
                    style={[styles.chip, expConnStatus === opt && styles.chipActive]}
                    onPress={() => setExpConnStatus(opt)}
                  >
                    <Text style={[styles.chipText, expConnStatus === opt && styles.chipTextActive]}>
                      {opt}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              <Text style={styles.filterLabel}>Gender</Text>
              <View style={styles.chipRow}>
                {['All', 'Male', 'Female', 'Other'].map((opt) => (
                  <TouchableOpacity
                    key={opt}
                    style={[styles.chip, expGender === opt && styles.chipActive]}
                    onPress={() => setExpGender(opt)}
                  >
                    <Text style={[styles.chipText, expGender === opt && styles.chipTextActive]}>
                      {opt}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              <View style={styles.twoColRow}>
                <View style={{ flex: 1, marginRight: spacing.sm }}>
                  <Input
                    label="Village / City"
                    placeholder="e.g. Indore"
                    value={expVillage}
                    onChangeText={setExpVillage}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Input
                    label="District"
                    placeholder="e.g. Indore"
                    value={expDistrict}
                    onChangeText={setExpDistrict}
                  />
                </View>
              </View>

              <View style={styles.twoColRow}>
                <View style={{ flex: 1, marginRight: spacing.sm }}>
                  <Input
                    label="From Date (YYYY-MM-DD)"
                    placeholder="e.g. 2026-01-01"
                    value={expFromDate}
                    onChangeText={setExpFromDate}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Input
                    label="To Date (YYYY-MM-DD)"
                    placeholder="e.g. 2026-12-31"
                    value={expToDate}
                    onChangeText={setExpToDate}
                  />
                </View>
              </View>
            </ScrollView>

            <View style={styles.modalFooter}>
              <Button
                title="Reset"
                variant="secondary"
                size="md"
                onPress={resetExportFilters}
                disabled={exporting}
                style={{ flex: 1, marginRight: spacing.sm }}
              />
              <Button
                title="Download Excel (.xlsx)"
                variant="primary"
                size="md"
                loading={exporting}
                icon={<Ionicons name="download-outline" size={16} color={colors.white} />}
                onPress={handleExportExcel}
                style={{ flex: 2 }}
              />
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  headerActionBtn: {
    padding: 8,
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
    borderRadius: borderRadius.md,
  },
  scrollContent: {
    padding: spacing.base,
    paddingBottom: 110, // Safe padding prevents cutting off behind bottom navigation bar
  },
  sectionTitle: {
    fontSize: typography.fontSizes.md,
    fontWeight: typography.fontWeights.bold,
    color: colors.text,
    marginBottom: spacing.sm,
    marginTop: spacing.xs,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.sm,
    marginTop: spacing.sm,
  },
  viewAllText: {
    color: colors.primary,
    fontSize: typography.fontSizes.sm,
    fontWeight: typography.fontWeights.bold,
  },
  quickActionsGrid: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: spacing.base,
  },
  actionCard: {
    flex: 1,
    backgroundColor: colors.white,
    borderRadius: borderRadius.md,
    padding: spacing.sm,
    alignItems: 'center',
    marginHorizontal: 3,
    borderWidth: 1,
    borderColor: colors.borderLight,
    elevation: 2,
    shadowColor: colors.shadow,
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 3,
  },
  actionIconBox: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
  },
  actionText: {
    fontSize: 11,
    fontWeight: typography.fontWeights.bold,
    color: colors.text,
    textAlign: 'center',
  },
  metricsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    marginBottom: spacing.xs,
  },
  metricCard: {
    width: '48.5%',
    padding: spacing.md,
    marginBottom: spacing.sm,
  },
  metricHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  metricLabel: {
    fontSize: typography.fontSizes.xs,
    color: colors.textSecondary,
    fontWeight: typography.fontWeights.medium,
  },
  metricValue: {
    fontSize: typography.fontSizes.xl,
    fontWeight: typography.fontWeights.bold,
  },
  metricHint: {
    fontSize: 10,
    color: colors.textMuted,
    marginTop: 2,
  },
  docOverviewCard: {
    backgroundColor: colors.lightBlue,
    borderColor: '#BFDBFE',
    marginBottom: spacing.md,
  },
  docOverviewRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  docIconBox: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#BFDBFE',
  },
  docOverviewTitle: {
    fontSize: typography.fontSizes.sm,
    fontWeight: typography.fontWeights.bold,
    color: colors.primary,
  },
  docOverviewSub: {
    fontSize: typography.fontSizes.xs,
    color: colors.textSecondary,
    marginTop: 2,
  },
  viewDocsBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 6,
    backgroundColor: colors.white,
    borderRadius: borderRadius.sm,
    borderWidth: 1,
    borderColor: '#BFDBFE',
  },
  viewDocsText: {
    fontSize: typography.fontSizes.xs,
    fontWeight: typography.fontWeights.bold,
    color: colors.primary,
  },
  customerCard: {
    padding: spacing.md,
    marginBottom: spacing.sm,
  },
  customerCardRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  avatarCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.lightBlue,
    borderWidth: 1,
    borderColor: '#BFDBFE',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInitial: {
    fontSize: typography.fontSizes.lg,
    fontWeight: typography.fontWeights.bold,
    color: colors.primary,
  },
  customerName: {
    fontSize: typography.fontSizes.sm,
    fontWeight: typography.fontWeights.bold,
    color: colors.text,
  },
  customerMeta: {
    fontSize: typography.fontSizes.xs,
    color: colors.textSecondary,
    marginTop: 2,
  },
  customerMobile: {
    fontSize: typography.fontSizes.xs,
    color: colors.textMuted,
    marginTop: 1,
  },
  activityItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.xs,
  },
  activityBorder: {
    borderBottomWidth: 1,
    borderBottomColor: colors.borderLight,
  },
  activityIcon: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: colors.lightBlue,
    alignItems: 'center',
    justifyContent: 'center',
  },
  activityDesc: {
    fontSize: typography.fontSizes.xs,
    color: colors.text,
    fontWeight: typography.fontWeights.medium,
  },
  activityTime: {
    fontSize: 10,
    color: colors.textMuted,
    marginTop: 2,
  },
  emptyCard: {
    padding: spacing.lg,
    alignItems: 'center',
  },
  emptyText: {
    fontSize: typography.fontSizes.sm,
    color: colors.textSecondary,
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FEE2E2',
    borderWidth: 1,
    borderColor: '#FCA5A5',
    padding: spacing.md,
    borderRadius: borderRadius.md,
    marginBottom: spacing.md,
  },
  errorBannerText: {
    flex: 1,
    fontSize: typography.fontSizes.xs,
    color: colors.error,
    marginLeft: spacing.sm,
    fontWeight: typography.fontWeights.medium,
  },
  retryBtn: {
    backgroundColor: colors.error,
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
    borderRadius: borderRadius.sm,
    marginLeft: spacing.sm,
  },
  retryBtnText: {
    color: colors.white,
    fontSize: typography.fontSizes.xs,
    fontWeight: typography.fontWeights.bold,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: colors.white,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: spacing.xl,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: spacing.md,
  },
  modalTitle: {
    fontSize: typography.fontSizes.lg,
    fontWeight: typography.fontWeights.bold,
    color: colors.text,
  },
  modalSubtitle: {
    fontSize: typography.fontSizes.xs,
    color: colors.textSecondary,
    marginTop: 2,
  },
  filterLabel: {
    fontSize: typography.fontSizes.xs,
    fontWeight: typography.fontWeights.bold,
    color: colors.text,
    marginBottom: 6,
    marginTop: spacing.xs,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: spacing.sm,
  },
  chip: {
    paddingVertical: 5,
    paddingHorizontal: 10,
    borderRadius: borderRadius.full,
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  chipActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  chipText: {
    fontSize: 11,
    color: colors.textSecondary,
    fontWeight: typography.fontWeights.medium,
  },
  chipTextActive: {
    color: colors.white,
    fontWeight: typography.fontWeights.bold,
  },
  twoColRow: {
    flexDirection: 'row',
  },
  modalFooter: {
    flexDirection: 'row',
    marginTop: spacing.md,
  },
});
