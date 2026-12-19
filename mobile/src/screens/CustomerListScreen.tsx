import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  RefreshControl,
  ActivityIndicator,
  Image,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { colors, typography, spacing, borderRadius } from '../theme';
import { Card, Badge, Header, Input, DocumentStatusIndicator, EmptyState, LoadingSpinner } from '../components';
import { CustomerService, Customer } from '../services/customer.service';
import { getErrorMessage } from '../utils/errorHelper';

interface CustomerListScreenProps {
  navigation: any;
  route?: any;
}

export const CustomerListScreen: React.FC<CustomerListScreenProps> = ({ navigation }) => {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [fetchError, setFetchError] = useState<string | null>(null);

  // Filters
  const [search, setSearch] = useState('');
  const [selectedStatus, setSelectedStatus] = useState<string>('All');
  const [selectedConnType, setSelectedConnType] = useState<string>('All');

  const statusOptions = ['All', 'Active', 'Pending KYC', 'Inactive'];

  const fetchCustomers = useCallback(
    async (pageNum: number = 1, shouldAppend: boolean = false) => {
      try {
        if (pageNum === 1) setLoading(true);
        else setLoadingMore(true);

        const res = await CustomerService.getCustomers({
          page: pageNum,
          limit: 15,
          search: search.trim() || undefined,
          status: selectedStatus !== 'All' ? selectedStatus : undefined,
          connectionType: selectedConnType !== 'All' ? selectedConnType : undefined,
          sortBy: 'createdAt',
          sortOrder: 'desc',
        });

        if (res.success) {
          setFetchError(null);
          if (shouldAppend) {
            setCustomers((prev) => [...prev, ...res.customers]);
          } else {
            setCustomers(res.customers);
          }
          setPage(res.pagination.page);
          setTotalPages(res.pagination.totalPages);
          setTotalCount(res.pagination.total);
        }
      } catch (err: any) {
        const msg = getErrorMessage(err, 'Failed to fetch customer records.');
        console.warn('[CustomerList] Fetch error:', msg);
        setFetchError(msg);
      } finally {
        setLoading(false);
        setLoadingMore(false);
        setRefreshing(false);
      }
    },
    [search, selectedStatus, selectedConnType]
  );

  useFocusEffect(
    useCallback(() => {
      fetchCustomers(1, false);
    }, [fetchCustomers])
  );

  const onRefresh = () => {
    setRefreshing(true);
    fetchCustomers(1, false);
  };

  const onEndReached = () => {
    if (!loading && !loadingMore && page < totalPages) {
      fetchCustomers(page + 1, true);
    }
  };

  const renderCustomerItem = ({ item }: { item: Customer }) => {
    const docStatus = item.documentStatus || {
      requiredCount: 0,
      uploadedRequiredCount: 0,
      isComplete: true,
      completionPercentage: 100,
    };

    return (
      <TouchableOpacity
        activeOpacity={0.8}
        onPress={() => navigation.navigate('CustomerProfile', { customerId: item.customerId })}
      >
        <Card style={styles.customerCard}>
          <View style={styles.cardHeaderRow}>
            <View style={styles.idBadge}>
              <Text style={styles.idText}>{item.customerId}</Text>
            </View>
            <Badge
              label={item.status}
              variant={
                item.status === 'Active'
                  ? 'success'
                  : item.status === 'Pending KYC'
                  ? 'pending'
                  : 'error'
              }
              size="sm"
            />
          </View>

          <View style={styles.nameRow}>
            <View style={styles.avatar}>
              {item.photographUrl ? (
                <Image source={{ uri: item.photographUrl }} style={styles.avatarImg} />
              ) : (
                <Text style={styles.avatarLetter}>
                  {item.fullName ? item.fullName[0].toUpperCase() : 'C'}
                </Text>
              )}
            </View>
            <View style={{ flex: 1, marginLeft: spacing.sm }}>
              <Text style={styles.fullName}>{item.fullName}</Text>
              <Text style={styles.mobileText}>
                <Ionicons name="call" size={12} color={colors.primary} />{' '}
                {item.mobileNumber || 'Not available'}
                {item.alternateMobileNumber ? ` / ${item.alternateMobileNumber}` : ''}
              </Text>
            </View>
          </View>

          <View style={styles.detailsGrid}>
            <View style={styles.detailItem}>
              <Text style={styles.detailLabel}>Consumer / LPG ID</Text>
              <Text style={styles.detailValue} numberOfLines={1}>
                {item.gasConnectionDetails?.consumerNumber
                  ? `${item.gasConnectionDetails.consumerNumber}${
                      item.gasConnectionDetails?.lpgId ? ` • ${item.gasConnectionDetails.lpgId}` : ''
                    }`
                  : item.gasConnectionDetails?.connectionNumber || '-'}
              </Text>
            </View>
            <View style={styles.detailItem}>
              <Text style={styles.detailLabel}>eKYC / Conn. Status</Text>
              <Text style={styles.detailValue} numberOfLines={1}>
                {item.kycDetails?.ekycStatus
                  ? `eKYC: ${item.kycDetails.ekycStatus}`
                  : item.gasConnectionDetails?.connectionType || 'Domestic'}
                {item.gasConnectionDetails?.consumerStatus
                  ? ` • ${item.gasConnectionDetails.consumerStatus}`
                  : ''}
              </Text>
            </View>
          </View>

          <View style={styles.addressRow}>
            <Ionicons name="location-outline" size={14} color={colors.textSecondary} />
            <Text style={styles.addressText} numberOfLines={1}>
              {[item.address?.villageCity, item.address?.district, item.address?.pinCode]
                .filter(Boolean)
                .join(', ')}
            </Text>
          </View>

          {/* KYC Document completion indicator */}
          <DocumentStatusIndicator
            requiredCount={docStatus.requiredCount}
            uploadedRequiredCount={docStatus.uploadedRequiredCount}
            completionPercentage={docStatus.completionPercentage}
            isComplete={docStatus.isComplete}
          />
        </Card>
      </TouchableOpacity>
    );
  };

  return (
    <View style={styles.container}>
      <Header
        title="Customers"
        subtitle={`${totalCount} Total Registered Records`}
        rightAction={
          <TouchableOpacity
            style={styles.addHeaderBtn}
            onPress={() => navigation.navigate('AddCustomer')}
          >
            <Ionicons name="person-add" size={18} color={colors.white} />
          </TouchableOpacity>
        }
      />

      {/* Search Input */}
      <View style={styles.searchContainer}>
        <Input
          placeholder="Search by name, ID, mobile, connection..."
          value={search}
          onChangeText={setSearch}
          leftIcon={<Ionicons name="search" size={18} color={colors.primary} />}
          rightIcon={
            search ? (
              <TouchableOpacity onPress={() => setSearch('')}>
                <Ionicons name="close-circle" size={18} color={colors.textMuted} />
              </TouchableOpacity>
            ) : undefined
          }
          containerStyle={{ marginBottom: spacing.xs }}
        />

        {/* Status Filters */}
        <View style={styles.filterTabsRow}>
          {statusOptions.map((st) => (
            <TouchableOpacity
              key={st}
              activeOpacity={0.7}
              onPress={() => setSelectedStatus(st)}
              style={[styles.filterChip, selectedStatus === st && styles.filterChipActive]}
            >
              <Text
                style={[
                  styles.filterChipText,
                  selectedStatus === st && styles.filterChipTextActive,
                ]}
              >
                {st}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      {/* Customer List */}
      {loading && !refreshing ? (
        <LoadingSpinner message="Searching customer records..." />
      ) : (
        <FlatList
          data={customers}
          keyExtractor={(item) => item._id || item.customerId}
          renderItem={renderCustomerItem}
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              colors={[colors.primary, colors.secondary]}
            />
          }
          onEndReached={onEndReached}
          onEndReachedThreshold={0.3}
          ListEmptyComponent={
            fetchError ? (
              <EmptyState
                icon="alert-circle-outline"
                title="Unable to Load Customers"
                description={fetchError}
                actionText="Tap to Retry"
                onAction={() => fetchCustomers(1, false)}
              />
            ) : (
              <EmptyState
                icon="people-outline"
                title="No Customers Found"
                description="No customer records match your search or filter criteria."
                actionText="Add New Customer"
                onAction={() => navigation.navigate('AddCustomer')}
              />
            )
          }
          ListFooterComponent={
            loadingMore ? (
              <View style={styles.footerLoader}>
                <ActivityIndicator size="small" color={colors.primary} />
                <Text style={styles.footerLoaderText}>Loading more customers...</Text>
              </View>
            ) : null
          }
        />
      )}

      {/* Floating Action Button */}
      <TouchableOpacity
        style={styles.fab}
        activeOpacity={0.8}
        onPress={() => navigation.navigate('AddCustomer')}
      >
        <Ionicons name="add" size={30} color={colors.white} />
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  addHeaderBtn: {
    padding: 8,
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
    borderRadius: borderRadius.md,
  },
  searchContainer: {
    backgroundColor: colors.white,
    paddingHorizontal: spacing.base,
    paddingTop: spacing.sm,
    paddingBottom: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderLight,
  },
  filterTabsRow: {
    flexDirection: 'row',
    marginTop: spacing.xs,
  },
  filterChip: {
    paddingVertical: 6,
    paddingHorizontal: 14,
    borderRadius: borderRadius.full,
    backgroundColor: '#F1F5F9',
    marginRight: 8,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  filterChipActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  filterChipText: {
    fontSize: typography.fontSizes.xs,
    fontWeight: typography.fontWeights.medium,
    color: colors.textSecondary,
  },
  filterChipTextActive: {
    color: colors.white,
    fontWeight: typography.fontWeights.bold,
  },
  listContent: {
    padding: spacing.base,
    paddingBottom: 110, // Generous padding so last items aren't cut off by navbar
  },
  customerCard: {
    padding: spacing.md,
    marginBottom: spacing.sm,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.xs,
  },
  idBadge: {
    backgroundColor: colors.lightBlue,
    borderWidth: 1,
    borderColor: '#BFDBFE',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: borderRadius.sm,
  },
  idText: {
    fontSize: typography.fontSizes.xs,
    fontWeight: typography.fontWeights.bold,
    color: colors.primary,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: spacing.xs,
  },
  avatar: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: colors.lightBlue,
    borderWidth: 1,
    borderColor: '#BFDBFE',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  avatarImg: {
    width: '100%',
    height: '100%',
  },
  avatarLetter: {
    fontSize: typography.fontSizes.md,
    fontWeight: typography.fontWeights.bold,
    color: colors.primary,
  },
  fullName: {
    fontSize: typography.fontSizes.md,
    fontWeight: typography.fontWeights.bold,
    color: colors.text,
  },
  mobileText: {
    fontSize: typography.fontSizes.xs,
    color: colors.textSecondary,
    marginTop: 2,
  },
  detailsGrid: {
    flexDirection: 'row',
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: colors.borderLight,
    padding: spacing.sm,
    borderRadius: borderRadius.sm,
    marginVertical: spacing.xs,
  },
  detailItem: {
    flex: 1,
  },
  detailLabel: {
    fontSize: 10,
    color: colors.textMuted,
  },
  detailValue: {
    fontSize: typography.fontSizes.xs,
    fontWeight: typography.fontWeights.bold,
    color: colors.text,
    marginTop: 1,
  },
  addressRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 2,
    marginBottom: spacing.xs,
  },
  addressText: {
    fontSize: typography.fontSizes.xs,
    color: colors.textSecondary,
    marginLeft: 4,
    flex: 1,
  },
  footerLoader: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.md,
  },
  footerLoaderText: {
    fontSize: typography.fontSizes.xs,
    color: colors.textSecondary,
    marginLeft: 8,
  },
  fab: {
    position: 'absolute',
    bottom: 24,
    right: 20,
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: colors.secondary, // Vibrant Red FAB
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 8,
    shadowColor: colors.shadow,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 6,
  },
});
