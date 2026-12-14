import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  RefreshControl,
  Share,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { colors, typography, spacing, borderRadius } from '../theme';
import { Header, Card, Badge, Input, EmptyState, LoadingSpinner } from '../components';
import { DocumentService, CustomerDocument } from '../services/document.service';
import { getErrorMessage } from '../utils/errorHelper';
import { showAlert } from '../utils/alertHelper';

interface DocumentsOverviewScreenProps {
  navigation: any;
}

export const DocumentsOverviewScreen: React.FC<DocumentsOverviewScreenProps> = ({
  navigation,
}) => {
  const [documents, setDocuments] = useState<CustomerDocument[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [fetchError, setFetchError] = useState<string | null>(null);

  // Filters
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [searchCustId, setSearchCustId] = useState('');

  const categories = ['All', 'Identity', 'Address Proof', 'Agency Documents', 'Other'];

  const fetchDocuments = useCallback(
    async (pageNum: number = 1) => {
      try {
        if (pageNum === 1) setLoading(true);
        const res = await DocumentService.getAllDocuments({
          page: pageNum,
          limit: 20,
          category: selectedCategory !== 'All' ? selectedCategory : undefined,
          customerId: searchCustId.trim() || undefined,
        });

        if (res.success) {
          setFetchError(null);
          setDocuments(res.documents);
          setTotal(res.pagination.total);
          setPage(res.pagination.page);
          setTotalPages(res.pagination.totalPages);
        }
      } catch (err: any) {
        const msg = getErrorMessage(err, 'Failed to fetch documents overview.');
        console.warn('[DocumentsOverview] Fetch error:', msg);
        setFetchError(msg);
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [selectedCategory, searchCustId]
  );

  useFocusEffect(
    useCallback(() => {
      fetchDocuments(1);
    }, [fetchDocuments])
  );

  const onRefresh = () => {
    setRefreshing(true);
    fetchDocuments(1);
  };

  const handlePreview = async (doc: CustomerDocument) => {
    try {
      const res = await DocumentService.getViewUrl(doc._id, false);
      navigation.navigate('DocumentPreview', {
        title: doc.documentType,
        fileName: doc.originalFileName,
        mimeType: doc.mimeType,
        viewUrl: res.viewUrl,
      });
    } catch (err: any) {
      showAlert('Preview Failed', getErrorMessage(err, 'Failed to generate view URL.'));
    }
  };

  const handleShare = async (doc: CustomerDocument) => {
    try {
      const res = await DocumentService.getViewUrl(doc._id, false);
      await Share.share({
        title: doc.documentType,
        message: `Shree Krishna Gas Agency - ${doc.documentType} (${doc.customerId}): ${res.viewUrl}`,
        url: res.viewUrl,
      });
    } catch (err: any) {
      showAlert('Share Failed', getErrorMessage(err, 'Failed to share document.'));
    }
  };

  const renderItem = ({ item }: { item: CustomerDocument }) => {
    return (
      <Card style={styles.card}>
        <View style={styles.cardRow}>
          <View style={styles.iconBox}>
            <Ionicons
              name={item.mimeType === 'application/pdf' ? 'document-text' : 'image'}
              size={24}
              color={colors.primary}
            />
          </View>

          <View style={{ flex: 1, marginLeft: spacing.sm }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <Text style={styles.docType}>{item.documentType}</Text>
              <Badge label={item.documentCategory} size="sm" variant="info" />
            </View>

            <TouchableOpacity
              onPress={() =>
                navigation.navigate('CustomerProfile', { customerId: item.customerId })
              }
            >
              <Text style={styles.customerLink}>
                {item.customer?.fullName || 'Customer'} ({item.customerId})
              </Text>
            </TouchableOpacity>

            <Text style={styles.metaText}>
              LPG: {item.customer?.gasConnectionDetails?.connectionNumber || '-'} • v{item.version}{' '}
              • {Math.round(item.fileSize / 1024)} KB
            </Text>

            <Text style={styles.dateText}>
              Uploaded: {new Date(item.uploadedAt).toLocaleString()}
            </Text>
          </View>
        </View>

        <View style={styles.actionsRow}>
          <TouchableOpacity
            style={styles.actionBtn}
            onPress={() => handlePreview(item)}
            activeOpacity={0.7}
          >
            <Ionicons name="eye-outline" size={16} color={colors.primary} />
            <Text style={styles.actionBtnText}>Preview</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.actionBtn}
            onPress={() => handleShare(item)}
            activeOpacity={0.7}
          >
            <Ionicons name="share-social-outline" size={16} color={colors.secondary} />
            <Text style={[styles.actionBtnText, { color: colors.secondary }]}>Share</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.actionBtn}
            onPress={() =>
              navigation.navigate('CustomerProfile', { customerId: item.customerId })
            }
            activeOpacity={0.7}
          >
            <Ionicons name="person-circle-outline" size={16} color={colors.textSecondary} />
            <Text style={[styles.actionBtnText, { color: colors.textSecondary }]}>Profile</Text>
          </TouchableOpacity>
        </View>
      </Card>
    );
  };

  return (
    <View style={styles.container}>
      <Header
        title="Documents Vault"
        subtitle={`${total} Total S3 Encrypted Documents`}
      />

      <View style={styles.filterSection}>
        <Input
          placeholder="Filter by Customer ID (e.g. SKG-10001)..."
          value={searchCustId}
          onChangeText={setSearchCustId}
          leftIcon={<Ionicons name="search" size={18} color={colors.primary} />}
          containerStyle={{ marginBottom: spacing.xs }}
        />

        {/* Category Pills */}
        <View style={styles.categoryPills}>
          {categories.map((c) => (
            <TouchableOpacity
              key={c}
              style={[styles.pill, selectedCategory === c && styles.pillActive]}
              onPress={() => setSelectedCategory(c)}
            >
              <Text style={[styles.pillText, selectedCategory === c && styles.pillTextActive]}>
                {c}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      {loading && !refreshing ? (
        <LoadingSpinner message="Loading documents overview..." />
      ) : (
        <FlatList
          data={documents}
          keyExtractor={(item) => item._id}
          renderItem={renderItem}
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              colors={[colors.primary, colors.secondary]}
            />
          }
          ListEmptyComponent={
            fetchError ? (
              <EmptyState
                icon="alert-circle-outline"
                title="Unable to Load Documents"
                description={fetchError}
                actionText="Tap to Retry"
                onAction={() => fetchDocuments(1)}
              />
            ) : (
              <EmptyState
                icon="folder-open-outline"
                title="No Documents Found"
                description="No documents match the selected category or customer ID filter."
              />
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
  filterSection: {
    backgroundColor: colors.white,
    paddingHorizontal: spacing.base,
    paddingTop: spacing.sm,
    paddingBottom: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderLight,
  },
  categoryPills: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 4,
  },
  pill: {
    paddingVertical: 5,
    paddingHorizontal: 12,
    borderRadius: borderRadius.full,
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  pillActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  pillText: {
    fontSize: typography.fontSizes.xs,
    color: colors.textSecondary,
    fontWeight: typography.fontWeights.medium,
  },
  pillTextActive: {
    color: colors.white,
    fontWeight: typography.fontWeights.bold,
  },
  listContent: {
    padding: spacing.base,
    paddingBottom: 110, // Safe padding preventing cut-off behind bottom navigation bar
  },
  card: {
    padding: spacing.md,
    marginBottom: spacing.sm,
  },
  cardRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  iconBox: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.lightBlue,
    borderWidth: 1,
    borderColor: '#BFDBFE',
    alignItems: 'center',
    justifyContent: 'center',
  },
  docType: {
    fontSize: typography.fontSizes.sm,
    fontWeight: typography.fontWeights.bold,
    color: colors.text,
  },
  customerLink: {
    fontSize: typography.fontSizes.xs,
    fontWeight: typography.fontWeights.bold,
    color: colors.primary,
    marginTop: 2,
  },
  metaText: {
    fontSize: 11,
    color: colors.textSecondary,
    marginTop: 2,
  },
  dateText: {
    fontSize: 10,
    color: colors.textMuted,
    marginTop: 2,
  },
  actionsRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: spacing.sm,
    marginTop: spacing.sm,
    paddingTop: spacing.xs,
    borderTopWidth: 1,
    borderTopColor: colors.borderLight,
  },
  actionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 4,
    paddingHorizontal: 10,
    borderRadius: borderRadius.sm,
    backgroundColor: '#F1F5F9',
  },
  actionBtnText: {
    fontSize: 11,
    fontWeight: typography.fontWeights.bold,
    color: colors.primary,
    marginLeft: 4,
  },
});
