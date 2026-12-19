import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  ActivityIndicator,
  Image,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, typography, spacing, borderRadius } from '../theme';
import { Header, Input, Card, Badge, EmptyState } from '../components';
import { CustomerService, Customer } from '../services/customer.service';
import { getErrorMessage } from '../utils/errorHelper';

interface SearchScreenProps {
  navigation: any;
}

export const SearchScreen: React.FC<SearchScreenProps> = ({ navigation }) => {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<Customer[]>([]);
  const [searching, setSearching] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);

  useEffect(() => {
    if (!query.trim() || query.trim().length < 2) {
      setResults([]);
      setSearching(false);
      setHasSearched(false);
      setSearchError(null);
      return;
    }

    const timer = setTimeout(async () => {
      try {
        setSearching(true);
        setSearchError(null);
        const res = await CustomerService.searchCustomers(query.trim());
        if (res.success) {
          setResults(res.customers);
        }
        setHasSearched(true);
      } catch (err: any) {
        const msg = getErrorMessage(err, 'Search operation failed.');
        console.warn('[Search] Error:', msg);
        setSearchError(msg);
        setHasSearched(true);
      } finally {
        setSearching(false);
      }
    }, 300); // 300ms debounce

    return () => clearTimeout(timer);
  }, [query]);

  return (
    <View style={styles.container}>
      <Header
        title="Search Customers"
        subtitle="Lookup by name, ID, mobile, connection"
        showBack
        onBack={() => navigation.goBack()}
      />

      <View style={styles.searchBox}>
        <Input
          placeholder="Type customer name, SKG ID, mobile..."
          autoFocus
          value={query}
          onChangeText={setQuery}
          leftIcon={<Ionicons name="search" size={20} color={colors.primary} />}
          rightIcon={
            query ? (
              <TouchableOpacity onPress={() => setQuery('')}>
                <Ionicons name="close-circle" size={20} color={colors.textMuted} />
              </TouchableOpacity>
            ) : undefined
          }
          containerStyle={{ marginBottom: 0 }}
        />
        <Text style={styles.hintText}>
          Tip: Enter at least 2 characters to search across 8,000 agency records.
        </Text>
      </View>

      {searching ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="small" color={colors.primary} />
          <Text style={styles.loadingText}>Searching records...</Text>
        </View>
      ) : (
        <FlatList
          data={results}
          keyExtractor={(item) => item._id || item.customerId}
          contentContainerStyle={styles.listContent}
          renderItem={({ item }) => (
            <TouchableOpacity
              activeOpacity={0.8}
              onPress={() =>
                navigation.navigate('CustomerProfile', { customerId: item.customerId })
              }
            >
              <Card style={styles.resultCard}>
                <View style={styles.row}>
                  <View style={styles.avatar}>
                    {item.photographUrl ? (
                      <Image source={{ uri: item.photographUrl }} style={styles.avatarImg} />
                    ) : (
                      <Text style={styles.avatarText}>
                        {item.fullName ? item.fullName[0].toUpperCase() : 'C'}
                      </Text>
                    )}
                  </View>
                  <View style={{ flex: 1, marginLeft: spacing.sm }}>
                    <Text style={styles.name}>{item.fullName}</Text>
                    <Text style={styles.meta}>
                      {item.customerId}
                      {item.gasConnectionDetails?.consumerNumber
                        ? ` • Consumer: ${item.gasConnectionDetails.consumerNumber}`
                        : ''}
                      {` • LPG: ${item.gasConnectionDetails?.lpgId || item.gasConnectionDetails?.connectionNumber || '-'}`}
                    </Text>
                    <Text style={styles.mobile}>
                      Mob: {item.mobileNumber || 'N/A'} •{' '}
                      {item.gasConnectionDetails?.deliveryArea || item.address?.villageCity || ''}
                      {item.kycDetails?.ekycStatus ? ` • eKYC: ${item.kycDetails.ekycStatus}` : ''}
                    </Text>
                  </View>
                  <Badge
                    label={item.status}
                    variant={item.status === 'Active' ? 'success' : 'pending'}
                    size="sm"
                  />
                </View>
              </Card>
            </TouchableOpacity>
          )}
          ListEmptyComponent={
            searchError ? (
              <EmptyState
                icon="alert-circle-outline"
                title="Search Failed"
                description={searchError}
              />
            ) : hasSearched ? (
              <EmptyState
                icon="search-outline"
                title="No Matching Customers"
                description={`No customer found matching "${query}". Try searching by connection number or phone.`}
              />
            ) : (
              <View style={styles.initialState}>
                <Ionicons name="search" size={48} color="#D1E7DD" />
                <Text style={styles.initialTitle}>Instant Customer Search</Text>
                <Text style={styles.initialSub}>
                  Quickly find any customer record by Name, SKG Customer ID, 10-digit Mobile Number,
                  or LPG Connection Number.
                </Text>
              </View>
            )
          }
        />
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  searchBox: {
    backgroundColor: colors.white,
    padding: spacing.base,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderLight,
  },
  hintText: {
    fontSize: 11,
    color: colors.textMuted,
    marginTop: 4,
  },
  loadingContainer: {
    padding: spacing.xl,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadingText: {
    marginLeft: 8,
    fontSize: typography.fontSizes.sm,
    color: colors.textSecondary,
  },
  listContent: {
    padding: spacing.base,
    paddingBottom: 110,
  },
  resultCard: {
    padding: spacing.md,
    marginBottom: spacing.sm,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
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
  avatarText: {
    fontSize: typography.fontSizes.md,
    fontWeight: typography.fontWeights.bold,
    color: colors.primary,
  },
  name: {
    fontSize: typography.fontSizes.sm,
    fontWeight: typography.fontWeights.bold,
    color: colors.text,
  },
  meta: {
    fontSize: typography.fontSizes.xs,
    color: colors.textSecondary,
    marginTop: 1,
  },
  mobile: {
    fontSize: typography.fontSizes.xs,
    color: colors.textMuted,
    marginTop: 1,
  },
  initialState: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xxl,
    marginTop: spacing.xl,
  },
  initialTitle: {
    fontSize: typography.fontSizes.md,
    fontWeight: typography.fontWeights.bold,
    color: colors.textSecondary,
    marginTop: spacing.sm,
  },
  initialSub: {
    fontSize: typography.fontSizes.xs,
    color: colors.textMuted,
    textAlign: 'center',
    lineHeight: 18,
    marginTop: 4,
    maxWidth: 280,
  },
});
