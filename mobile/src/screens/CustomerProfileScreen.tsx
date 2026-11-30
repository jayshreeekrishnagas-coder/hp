import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  Modal,
  Image,
  RefreshControl,
  Share,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import * as DocumentPicker from 'expo-document-picker';
import * as FileSystem from 'expo-file-system';
import { colors, typography, spacing, borderRadius } from '../theme';
import {
  Header,
  Card,
  Badge,
  Button,
  LoadingSpinner,
  DocumentStatusIndicator,
  ConfirmationDialog,
  Input,
} from '../components';
import { CustomerService, Customer } from '../services/customer.service';
import { DocumentService, CustomerDocument } from '../services/document.service';
import { getErrorMessage } from '../utils/errorHelper';

interface CustomerProfileScreenProps {
  route: any;
  navigation: any;
}

export const CustomerProfileScreen: React.FC<CustomerProfileScreenProps> = ({
  route,
  navigation,
}) => {
  const { customerId } = route.params;

  const [customer, setCustomer] = useState<Customer | null>(null);
  const [documents, setDocuments] = useState<CustomerDocument[]>([]);
  const [documentTypes, setDocumentTypes] = useState<any[]>([]);
  const [documentStatus, setDocumentStatus] = useState<any>({
    requiredCount: 0,
    uploadedRequiredCount: 0,
    isComplete: false,
    completionPercentage: 0,
    missingRequired: [],
  });
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [activeTab, setActiveTab] = useState<
    'Overview' | 'Personal' | 'Connection' | 'Documents' | 'Activity'
  >('Overview');

  // Modals & Dialogs
  const [deleteConfirmVisible, setDeleteConfirmVisible] = useState(false);
  const [deleteDocConfirmVisible, setDeleteDocConfirmVisible] = useState(false);
  const [selectedDocToDelete, setSelectedDocToDelete] = useState<CustomerDocument | null>(null);
  const [uploadModalVisible, setUploadModalVisible] = useState(false);
  const [selectedUploadType, setSelectedUploadType] = useState<any>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadProgressMsg, setUploadProgressMsg] = useState('');

  // Edit Customer Modal State
  const [editModalVisible, setEditModalVisible] = useState(false);
  const [editFullName, setEditFullName] = useState('');
  const [editMobile, setEditMobile] = useState('');
  const [editVillage, setEditVillage] = useState('');
  const [editDistrict, setEditDistrict] = useState('');
  const [editState, setEditState] = useState('');
  const [editPin, setEditPin] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);

  const fetchProfile = useCallback(async () => {
    try {
      setLoading(true);
      const res = await CustomerService.getCustomerById(customerId);
      if (res.success) {
        setCustomer(res.customer);
        setDocuments(res.documents || []);
        setDocumentStatus(res.documentStatus);
        setDocumentTypes(res.documentTypes || []);

        // Prepopulate edit fields
        setEditFullName(res.customer.fullName);
        setEditMobile(res.customer.mobileNumber);
        setEditVillage(res.customer.address?.villageCity || '');
        setEditDistrict(res.customer.address?.district || '');
        setEditState(res.customer.address?.state || '');
        setEditPin(res.customer.address?.pinCode || '');
      }
    } catch (err: any) {
      Alert.alert('Unable to Load Profile', getErrorMessage(err, 'Failed to load customer profile. Please check network.'));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [customerId]);

  useEffect(() => {
    fetchProfile();
  }, [fetchProfile]);

  const onRefresh = () => {
    setRefreshing(true);
    fetchProfile();
  };

  // Handle Document Selection & Upload to S3
  const handlePickDocument = async (source: 'camera' | 'gallery' | 'pdf') => {
    if (!selectedUploadType || !customer) return;

    try {
      let fileUri = '';
      let fileName = '';
      let mimeType = 'image/jpeg';
      let fileSize = 0;

      if (source === 'camera') {
        const { status } = await ImagePicker.requestCameraPermissionsAsync();
        if (status !== 'granted') {
          Alert.alert('Permission Denied', 'Camera permission required.');
          return;
        }
        const res = await ImagePicker.launchCameraAsync({ quality: 0.8 });
        if (res.canceled || !res.assets[0]) return;
        fileUri = res.assets[0].uri;
        fileName = `${selectedUploadType.name.replace(/\s+/g, '_')}_${Date.now()}.jpg`;
        mimeType = 'image/jpeg';
        fileSize = res.assets[0].fileSize || 450000;
      } else if (source === 'gallery') {
        const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (status !== 'granted') {
          Alert.alert('Permission Denied', 'Gallery permission required.');
          return;
        }
        const res = await ImagePicker.launchImageLibraryAsync({ quality: 0.8 });
        if (res.canceled || !res.assets[0]) return;
        fileUri = res.assets[0].uri;
        fileName = `${selectedUploadType.name.replace(/\s+/g, '_')}_${Date.now()}.jpg`;
        mimeType = 'image/jpeg';
        fileSize = res.assets[0].fileSize || 450000;
      } else if (source === 'pdf') {
        const res = await DocumentPicker.getDocumentAsync({
          type: ['application/pdf'],
          copyToCacheDirectory: true,
        });
        if (res.canceled || !res.assets[0]) return;
        fileUri = res.assets[0].uri;
        fileName = res.assets[0].name || `${selectedUploadType.name}.pdf`;
        mimeType = 'application/pdf';
        fileSize = res.assets[0].size || 600000;
      }

      setUploading(true);
      setUploadProgressMsg('Requesting secure S3 upload authorization...');

      // 1. Get presigned upload URL from backend
      const uploadUrlRes = await DocumentService.getUploadUrl({
        customerId: customer.customerId,
        documentType: selectedUploadType.name,
        category: selectedUploadType.category,
        originalFileName: fileName,
        mimeType,
        fileSize,
      });

      setUploadProgressMsg('Uploading document directly to private AWS S3 bucket...');

      // 2. Fetch local blob and PUT directly to S3
      const blob = await (await fetch(fileUri)).blob();
      await DocumentService.uploadDirectToS3(uploadUrlRes.uploadUrl, blob, mimeType);

      setUploadProgressMsg('Verifying document and saving agency record...');

      // 3. Confirm with backend
      await DocumentService.confirmUpload({
        customerId: customer.customerId,
        documentType: selectedUploadType.name,
        category: selectedUploadType.category,
        s3Key: uploadUrlRes.s3Key,
        originalFileName: fileName,
        mimeType,
        fileSize,
      });

      setUploadModalVisible(false);
      Alert.alert('Upload Successful', `${selectedUploadType.name} uploaded and encrypted in S3.`);
      fetchProfile();
    } catch (err: any) {
      console.error('[Upload error]', err);
      Alert.alert('Upload Failed', getErrorMessage(err, 'Unable to upload file to S3.'));
    } finally {
      setUploading(false);
      setUploadProgressMsg('');
    }
  };

  // Preview Document
  const handlePreviewDocument = async (doc: CustomerDocument) => {
    try {
      const res = await DocumentService.getViewUrl(doc._id, false);
      navigation.navigate('DocumentPreview', {
        title: doc.documentType,
        fileName: doc.originalFileName,
        mimeType: doc.mimeType,
        viewUrl: res.viewUrl,
      });
    } catch (err: any) {
      Alert.alert('Preview Failed', getErrorMessage(err, 'Failed to generate document view URL.'));
    }
  };

  // Share Document
  const handleShareDocument = async (doc: CustomerDocument) => {
    try {
      const res = await DocumentService.getViewUrl(doc._id, false);
      await Share.share({
        title: doc.documentType,
        message: `Shree Krishna Gas Agency - ${doc.documentType} for ${customer?.fullName} (${customer?.customerId}): ${res.viewUrl}`,
        url: res.viewUrl,
      });
    } catch (err: any) {
      Alert.alert('Share Failed', getErrorMessage(err, 'Failed to share document.'));
    }
  };

  // Delete Document
  const confirmDeleteDocument = async () => {
    if (!selectedDocToDelete) return;
    try {
      await DocumentService.deleteDocument(selectedDocToDelete._id);
      setDeleteDocConfirmVisible(false);
      setSelectedDocToDelete(null);
      Alert.alert('Deleted', 'Document has been archived.');
      fetchProfile();
    } catch (err: any) {
      Alert.alert('Archive Failed', getErrorMessage(err, 'Failed to archive document.'));
    }
  };

  // Soft Delete Customer
  const confirmDeleteCustomer = async () => {
    if (!customer) return;
    try {
      await CustomerService.deleteCustomer(customer.customerId);
      setDeleteConfirmVisible(false);
      Alert.alert('Customer Removed', 'Customer record has been soft-deleted.', [
        { text: 'OK', onPress: () => navigation.goBack() },
      ]);
    } catch (err: any) {
      Alert.alert('Delete Failed', getErrorMessage(err, 'Failed to soft-delete customer record.'));
    }
  };

  // Save Customer Edits
  const handleSaveEdit = async () => {
    if (!customer) return;

    const missing: string[] = [];
    if (!editFullName.trim() || editFullName.trim().length < 2) {
      missing.push('Full Name (minimum 2 characters)');
    }
    if (!editMobile.trim() || !/^[0-9]{10}$/.test(editMobile.trim())) {
      missing.push('Valid 10-digit Mobile Number');
    }
    if (!editVillage.trim()) {
      missing.push('Village / City');
    }
    if (!editDistrict.trim()) {
      missing.push('District');
    }
    if (!editState.trim()) {
      missing.push('State');
    }
    if (!editPin.trim() || editPin.trim().length < 6) {
      missing.push('Valid 6-digit PIN Code');
    }

    if (missing.length > 0) {
      Alert.alert(
        'Required Fields Incomplete',
        `Please correct or fill the following required details:\n\n• ${missing.join('\n• ')}`
      );
      return;
    }

    try {
      setSavingEdit(true);
      await CustomerService.updateCustomer(customer.customerId, {
        fullName: editFullName.trim(),
        mobileNumber: editMobile.trim(),
        address: {
          villageCity: editVillage.trim(),
          district: editDistrict.trim(),
          state: editState.trim(),
          pinCode: editPin.trim(),
        },
      });
      setEditModalVisible(false);
      Alert.alert('Success', 'Customer profile updated successfully.');
      fetchProfile();
    } catch (err: any) {
      Alert.alert('Update Failed', getErrorMessage(err, 'Failed to update customer profile.'));
    } finally {
      setSavingEdit(false);
    }
  };

  if (loading && !refreshing) {
    return (
      <View style={styles.container}>
        <Header title="Customer Profile" showBack onBack={() => navigation.goBack()} />
        <LoadingSpinner message="Loading customer record & verified documents..." />
      </View>
    );
  }

  if (!customer) {
    return (
      <View style={styles.container}>
        <Header title="Customer Profile" showBack onBack={() => navigation.goBack()} />
        <View style={styles.errorContainer}>
          <Ionicons name="alert-circle-outline" size={48} color={colors.error} />
          <Text style={styles.errorTitle}>Customer Not Found</Text>
          <Button title="Back to Customers" onPress={() => navigation.goBack()} />
        </View>
      </View>
    );
  }

  const categories = ['Identity', 'Address Proof', 'Agency Documents', 'Other'];

  return (
    <View style={styles.container}>
      <Header
        title={customer.fullName}
        subtitle={`${customer.customerId} • LPG: ${customer.gasConnectionDetails?.connectionNumber}`}
        showBack
        onBack={() => navigation.goBack()}
        rightAction={
          <TouchableOpacity
            style={styles.headerBtn}
            onPress={() => setEditModalVisible(true)}
          >
            <Ionicons name="pencil" size={18} color={colors.white} />
          </TouchableOpacity>
        }
      />

      {/* Tabs */}
      <View style={styles.tabsRow}>
        {(['Overview', 'Personal', 'Connection', 'Documents'] as const).map((tab) => (
          <TouchableOpacity
            key={tab}
            style={[styles.tabButton, activeTab === tab && styles.tabButtonActive]}
            onPress={() => setActiveTab(tab)}
          >
            <Text style={[styles.tabText, activeTab === tab && styles.tabTextActive]}>{tab}</Text>
          </TouchableOpacity>
        ))}
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            colors={[colors.primary]}
          />
        }
      >
        {/* TAB 1: OVERVIEW */}
        {activeTab === 'Overview' && (
          <>
            {/* Header Identity Card */}
            <Card style={styles.idCard}>
              <View style={styles.idRow}>
                <View style={styles.avatarBox}>
                  {customer.photographKey ? (
                    <Image
                      source={{
                        uri: `http://localhost:5000/api/documents/mock-view?key=${encodeURIComponent(
                          customer.photographKey
                        )}`,
                      }}
                      style={styles.avatarImg}
                    />
                  ) : (
                    <Text style={styles.avatarInitial}>
                      {customer.fullName ? customer.fullName[0].toUpperCase() : 'C'}
                    </Text>
                  )}
                </View>

                <View style={{ flex: 1, marginLeft: spacing.md }}>
                  <Text style={styles.custName}>{customer.fullName}</Text>
                  <Text style={styles.custIdBadge}>{customer.customerId}</Text>
                  <Text style={styles.custConn}>
                    Connection: {customer.gasConnectionDetails?.connectionNumber}
                  </Text>
                  <Text style={styles.custMobile}>Mobile: {customer.mobileNumber}</Text>
                </View>

                <Badge
                  label={customer.status}
                  variant={customer.status === 'Active' ? 'success' : 'pending'}
                />
              </View>

              {/* Document Completion Indicator */}
              <View style={{ marginTop: spacing.md, paddingTop: spacing.sm, borderTopWidth: 1, borderTopColor: colors.borderLight }}>
                <DocumentStatusIndicator
                  requiredCount={documentStatus.requiredCount}
                  uploadedRequiredCount={documentStatus.uploadedRequiredCount}
                  completionPercentage={documentStatus.completionPercentage}
                  isComplete={documentStatus.isComplete}
                />
              </View>
            </Card>

            {/* Quick Actions */}
            <View style={styles.overviewActionsRow}>
              <Button
                title="Add Document"
                variant="primary"
                size="md"
                icon={<Ionicons name="cloud-upload" size={16} color={colors.white} />}
                onPress={() => {
                  setSelectedUploadType(documentTypes[0] || { name: 'Aadhaar Front', category: 'Identity' });
                  setUploadModalVisible(true);
                }}
                style={{ flex: 1, marginRight: spacing.sm }}
              />
              <Button
                title="Edit Details"
                variant="secondary"
                size="md"
                icon={<Ionicons name="create-outline" size={16} color={colors.primaryDark} />}
                onPress={() => setEditModalVisible(true)}
                style={{ flex: 1 }}
              />
            </View>

            {/* Missing Required Documents Alert */}
            {!documentStatus.isComplete && documentStatus.missingRequired?.length > 0 && (
              <View style={styles.missingDocsAlert}>
                <Ionicons name="alert-circle" size={22} color={colors.pending} />
                <View style={{ flex: 1, marginLeft: spacing.sm }}>
                  <Text style={styles.missingDocsTitle}>Pending Required Documents</Text>
                  <Text style={styles.missingDocsList}>
                    {documentStatus.missingRequired.join(', ')}
                  </Text>
                </View>
              </View>
            )}

            {/* Quick Summary Cards */}
            <Card style={styles.summaryCard}>
              <Text style={styles.cardHeading}>Gas Connection Summary</Text>
              <View style={styles.gridRow}>
                <View style={styles.gridCol}>
                  <Text style={styles.colLabel}>Connection Type</Text>
                  <Text style={styles.colVal}>
                    {customer.gasConnectionDetails?.connectionType}
                  </Text>
                </View>
                <View style={styles.gridCol}>
                  <Text style={styles.colLabel}>Cylinders</Text>
                  <Text style={styles.colVal}>
                    {customer.gasConnectionDetails?.cylinderCount} Cyl /{' '}
                    {customer.gasConnectionDetails?.regulatorCount} Reg
                  </Text>
                </View>
              </View>
            </Card>

            <Card style={styles.summaryCard}>
              <Text style={styles.cardHeading}>Primary Address</Text>
              <Text style={styles.addressDisplay}>
                {[
                  customer.address?.houseNumber,
                  customer.address?.streetLocality,
                  customer.address?.villageCity,
                  customer.address?.district,
                  customer.address?.state,
                  `PIN: ${customer.address?.pinCode}`,
                ]
                  .filter(Boolean)
                  .join(', ')}
              </Text>
            </Card>

            {/* Danger Zone */}
            <Button
              title="Delete / Soft-Delete Customer Record"
              variant="danger"
              size="md"
              icon={<Ionicons name="trash-outline" size={16} color={colors.white} />}
              onPress={() => setDeleteConfirmVisible(true)}
              style={{ marginTop: spacing.md }}
            />
          </>
        )}

        {/* TAB 2: PERSONAL INFORMATION */}
        {activeTab === 'Personal' && (
          <Card style={styles.tabCard}>
            <Text style={styles.cardHeading}>Personal Information</Text>
            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>Full Name</Text>
              <Text style={styles.infoValue}>{customer.fullName}</Text>
            </View>
            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>Primary Mobile</Text>
              <Text style={styles.infoValue}>{customer.mobileNumber}</Text>
            </View>
            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>Alternate Mobile</Text>
              <Text style={styles.infoValue}>{customer.alternateMobileNumber || '-'}</Text>
            </View>
            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>Date of Birth</Text>
              <Text style={styles.infoValue}>
                {customer.dateOfBirth
                  ? new Date(customer.dateOfBirth).toLocaleDateString()
                  : '-'}
              </Text>
            </View>
            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>Gender</Text>
              <Text style={styles.infoValue}>{customer.gender || 'Not specified'}</Text>
            </View>

            <Text style={[styles.cardHeading, { marginTop: spacing.lg }]}>Address Details</Text>
            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>House / Flat No.</Text>
              <Text style={styles.infoValue}>{customer.address?.houseNumber || '-'}</Text>
            </View>
            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>Street / Locality</Text>
              <Text style={styles.infoValue}>{customer.address?.streetLocality || '-'}</Text>
            </View>
            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>Village / City</Text>
              <Text style={styles.infoValue}>{customer.address?.villageCity}</Text>
            </View>
            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>District</Text>
              <Text style={styles.infoValue}>{customer.address?.district}</Text>
            </View>
            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>State</Text>
              <Text style={styles.infoValue}>{customer.address?.state}</Text>
            </View>
            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>PIN Code</Text>
              <Text style={styles.infoValue}>{customer.address?.pinCode}</Text>
            </View>
          </Card>
        )}

        {/* TAB 3: GAS CONNECTION */}
        {activeTab === 'Connection' && (
          <Card style={styles.tabCard}>
            <Text style={styles.cardHeading}>Gas Connection Details</Text>
            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>LPG Connection Number</Text>
              <Text style={styles.infoValue}>
                {customer.gasConnectionDetails?.connectionNumber}
              </Text>
            </View>
            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>Consumer Number</Text>
              <Text style={styles.infoValue}>
                {customer.gasConnectionDetails?.consumerNumber || '-'}
              </Text>
            </View>
            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>Connection Type</Text>
              <Text style={styles.infoValue}>
                {customer.gasConnectionDetails?.connectionType}
              </Text>
            </View>
            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>Connection Status</Text>
              <Badge
                label={customer.gasConnectionDetails?.connectionStatus || 'Active'}
                variant={
                  customer.gasConnectionDetails?.connectionStatus === 'Active'
                    ? 'success'
                    : 'pending'
                }
                size="sm"
              />
            </View>
            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>Cylinder Count</Text>
              <Text style={styles.infoValue}>
                {customer.gasConnectionDetails?.cylinderCount}
              </Text>
            </View>
            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>Regulator Count</Text>
              <Text style={styles.infoValue}>
                {customer.gasConnectionDetails?.regulatorCount}
              </Text>
            </View>
            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>Connection Date</Text>
              <Text style={styles.infoValue}>
                {customer.gasConnectionDetails?.connectionDate
                  ? new Date(customer.gasConnectionDetails.connectionDate).toLocaleDateString()
                  : '-'}
              </Text>
            </View>
            {Boolean(customer.gasConnectionDetails?.agencyNotes) && (
              <View style={styles.infoRow}>
                <Text style={styles.infoLabel}>Agency Notes</Text>
                <Text style={styles.infoValue}>
                  {customer.gasConnectionDetails?.agencyNotes}
                </Text>
              </View>
            )}
          </Card>
        )}

        {/* TAB 4: DOCUMENTS MANAGEMENT */}
        {activeTab === 'Documents' && (
          <View>
            {/* Header with Upload CTA */}
            <View style={styles.docHeaderRow}>
              <Text style={styles.cardHeading}>Customer Documents</Text>
              <Button
                title="+ Upload Document"
                variant="primary"
                size="sm"
                onPress={() => {
                  setSelectedUploadType(documentTypes[0] || { name: 'Aadhaar Front', category: 'Identity' });
                  setUploadModalVisible(true);
                }}
              />
            </View>

            {categories.map((cat) => {
              const catDocs = documents.filter((d) => d.documentCategory === cat);
              const catTypes = documentTypes.filter((dt) => dt.category === cat);

              return (
                <View key={cat} style={styles.categorySection}>
                  <View style={styles.catHeader}>
                    <Text style={styles.catTitle}>{cat}</Text>
                    <Text style={styles.catCount}>
                      {catDocs.length} uploaded / {catTypes.length} configured
                    </Text>
                  </View>

                  {catTypes.map((dt) => {
                    const uploadedDoc = catDocs.find((d) => d.documentType === dt.name);

                    return (
                      <Card key={dt._id || dt.name} style={styles.docCard}>
                        <View style={styles.docRow}>
                          <View
                            style={[
                              styles.docStatusIcon,
                              uploadedDoc ? styles.docSuccessBg : styles.docPendingBg,
                            ]}
                          >
                            <Ionicons
                              name={uploadedDoc ? 'document-text' : 'alert'}
                              size={20}
                              color={uploadedDoc ? colors.primary : colors.pending}
                            />
                          </View>

                          <View style={{ flex: 1, marginLeft: spacing.sm }}>
                            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                              <Text style={styles.docName}>{dt.name}</Text>
                              {dt.isRequired && (
                                <Text style={styles.requiredStar}> *Required</Text>
                              )}
                            </View>

                            {uploadedDoc ? (
                              <>
                                <Text style={styles.docMeta}>
                                  v{uploadedDoc.version} •{' '}
                                  {Math.round(uploadedDoc.fileSize / 1024)} KB •{' '}
                                  {new Date(uploadedDoc.uploadedAt).toLocaleDateString()}
                                </Text>
                                <Text style={styles.docFile} numberOfLines={1}>
                                  {uploadedDoc.originalFileName}
                                </Text>
                              </>
                            ) : (
                              <Text style={styles.docMissingText}>Not yet uploaded</Text>
                            )}
                          </View>

                          {/* Actions */}
                          {uploadedDoc ? (
                            <View style={styles.docActionButtons}>
                              <TouchableOpacity
                                style={styles.docIconBtn}
                                onPress={() => handlePreviewDocument(uploadedDoc)}
                              >
                                <Ionicons name="eye-outline" size={18} color={colors.primary} />
                              </TouchableOpacity>
                              <TouchableOpacity
                                style={styles.docIconBtn}
                                onPress={() => handleShareDocument(uploadedDoc)}
                              >
                                <Ionicons name="share-social-outline" size={18} color={colors.info} />
                              </TouchableOpacity>
                              <TouchableOpacity
                                style={styles.docIconBtn}
                                onPress={() => {
                                  setSelectedDocToDelete(uploadedDoc);
                                  setDeleteDocConfirmVisible(true);
                                }}
                              >
                                <Ionicons name="trash-outline" size={18} color={colors.error} />
                              </TouchableOpacity>
                            </View>
                          ) : (
                            <Button
                              title="Upload"
                              variant="outline"
                              size="sm"
                              onPress={() => {
                                setSelectedUploadType(dt);
                                setUploadModalVisible(true);
                              }}
                            />
                          )}
                        </View>
                      </Card>
                    );
                  })}
                </View>
              );
            })}
          </View>
        )}
      </ScrollView>

      {/* Upload Document Modal */}
      <Modal visible={uploadModalVisible} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalHeading}>Upload Document</Text>
              <TouchableOpacity onPress={() => !uploading && setUploadModalVisible(false)}>
                <Ionicons name="close" size={24} color={colors.text} />
              </TouchableOpacity>
            </View>

            <Text style={styles.modalSubheading}>
              Select document type and choose an upload source:
            </Text>

            {/* Type selector */}
            <ScrollView horizontal style={styles.typeScrollView} showsHorizontalScrollIndicator={false}>
              {documentTypes.map((dt) => (
                <TouchableOpacity
                  key={dt._id || dt.name}
                  style={[
                    styles.typeSelectChip,
                    selectedUploadType?.name === dt.name && styles.typeSelectChipActive,
                  ]}
                  onPress={() => setSelectedUploadType(dt)}
                >
                  <Text
                    style={[
                      styles.typeSelectChipText,
                      selectedUploadType?.name === dt.name && styles.typeSelectChipTextActive,
                    ]}
                  >
                    {dt.name}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>

            {uploading ? (
              <View style={styles.uploadProgressBox}>
                <LoadingSpinner message={uploadProgressMsg} />
              </View>
            ) : (
              <View style={styles.uploadOptions}>
                <TouchableOpacity
                  style={styles.uploadOptionBtn}
                  onPress={() => handlePickDocument('camera')}
                >
                  <View style={[styles.uploadIconCircle, { backgroundColor: '#EAF6EE' }]}>
                    <Ionicons name="camera" size={28} color={colors.primary} />
                  </View>
                  <Text style={styles.uploadOptionTitle}>Take Photo</Text>
                  <Text style={styles.uploadOptionSub}>Capture document with camera</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.uploadOptionBtn}
                  onPress={() => handlePickDocument('gallery')}
                >
                  <View style={[styles.uploadIconCircle, { backgroundColor: '#EBF8FF' }]}>
                    <Ionicons name="images" size={28} color={colors.info} />
                  </View>
                  <Text style={styles.uploadOptionTitle}>From Gallery</Text>
                  <Text style={styles.uploadOptionSub}>Select JPG or PNG from gallery</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.uploadOptionBtn}
                  onPress={() => handlePickDocument('pdf')}
                >
                  <View style={[styles.uploadIconCircle, { backgroundColor: '#FAF5FF' }]}>
                    <Ionicons name="document-attach" size={28} color="#6B46C1" />
                  </View>
                  <Text style={styles.uploadOptionTitle}>Choose PDF</Text>
                  <Text style={styles.uploadOptionSub}>Select PDF file from device</Text>
                </TouchableOpacity>
              </View>
            )}
          </View>
        </View>
      </Modal>

      {/* Edit Customer Modal */}
      <Modal visible={editModalVisible} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalHeading}>Edit Customer Details</Text>
              <TouchableOpacity onPress={() => !savingEdit && setEditModalVisible(false)}>
                <Ionicons name="close" size={24} color={colors.text} />
              </TouchableOpacity>
            </View>

            <ScrollView style={{ maxHeight: 400 }}>
              <Input
                label="Full Name *"
                placeholder="e.g. Rameshwar Patidar"
                value={editFullName}
                onChangeText={setEditFullName}
              />
              <Input
                label="Mobile Number (10 digits) *"
                placeholder="e.g. 9826012345"
                value={editMobile}
                onChangeText={setEditMobile}
                keyboardType="phone-pad"
                maxLength={10}
              />
              <Input
                label="Village / City *"
                placeholder="e.g. Indore"
                value={editVillage}
                onChangeText={setEditVillage}
              />
              <Input
                label="District *"
                placeholder="e.g. Indore"
                value={editDistrict}
                onChangeText={setEditDistrict}
              />
              <Input
                label="State *"
                placeholder="e.g. Madhya Pradesh"
                value={editState}
                onChangeText={setEditState}
              />
              <Input
                label="PIN Code (6 digits) *"
                placeholder="e.g. 452001"
                value={editPin}
                onChangeText={setEditPin}
                keyboardType="numeric"
                maxLength={6}
              />
            </ScrollView>

            <View style={styles.modalButtonRow}>
              <Button
                title="Cancel"
                variant="secondary"
                size="md"
                onPress={() => setEditModalVisible(false)}
                style={{ flex: 1, marginRight: spacing.sm }}
              />
              <Button
                title="Save Changes"
                variant="primary"
                size="md"
                loading={savingEdit}
                onPress={handleSaveEdit}
                style={{ flex: 1 }}
              />
            </View>
          </View>
        </View>
      </Modal>

      {/* Delete Customer Confirmation */}
      <ConfirmationDialog
        visible={deleteConfirmVisible}
        title="Delete Customer Record?"
        message={`Are you sure you want to soft-delete customer ${customer.fullName} (${customer.customerId})? The record can be restored later if needed.`}
        confirmText="Soft-Delete"
        isDestructive
        onConfirm={confirmDeleteCustomer}
        onCancel={() => setDeleteConfirmVisible(false)}
      />

      {/* Delete Document Confirmation */}
      <ConfirmationDialog
        visible={deleteDocConfirmVisible}
        title="Archive Document?"
        message={`Are you sure you want to archive ${selectedDocToDelete?.documentType}? It will be removed from active customer records.`}
        confirmText="Archive"
        isDestructive
        onConfirm={confirmDeleteDocument}
        onCancel={() => {
          setDeleteDocConfirmVisible(false);
          setSelectedDocToDelete(null);
        }}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  headerBtn: {
    padding: 6,
    backgroundColor: colors.primaryDark,
    borderRadius: borderRadius.md,
  },
  tabsRow: {
    flexDirection: 'row',
    backgroundColor: colors.white,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderLight,
  },
  tabButton: {
    flex: 1,
    paddingVertical: spacing.md,
    alignItems: 'center',
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
  },
  tabButtonActive: {
    borderBottomColor: colors.primary,
  },
  tabText: {
    fontSize: typography.fontSizes.xs,
    fontWeight: typography.fontWeights.medium,
    color: colors.textSecondary,
  },
  tabTextActive: {
    color: colors.primary,
    fontWeight: typography.fontWeights.bold,
  },
  scrollContent: {
    padding: spacing.base,
    paddingBottom: 110, // Safe padding preventing bottom navigation bar cut-off
  },
  idCard: {
    padding: spacing.base,
  },
  idRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  avatarBox: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: colors.lightGreen,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  avatarImg: {
    width: '100%',
    height: '100%',
  },
  avatarInitial: {
    fontSize: typography.fontSizes.xl,
    fontWeight: typography.fontWeights.bold,
    color: colors.primaryDark,
  },
  custName: {
    fontSize: typography.fontSizes.md,
    fontWeight: typography.fontWeights.bold,
    color: colors.text,
  },
  custIdBadge: {
    fontSize: typography.fontSizes.xs,
    fontWeight: typography.fontWeights.semiBold,
    color: colors.primary,
    marginTop: 2,
  },
  custConn: {
    fontSize: typography.fontSizes.xs,
    color: colors.textSecondary,
    marginTop: 2,
  },
  custMobile: {
    fontSize: typography.fontSizes.xs,
    color: colors.textMuted,
    marginTop: 1,
  },
  overviewActionsRow: {
    flexDirection: 'row',
    marginBottom: spacing.md,
  },
  missingDocsAlert: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.lightRed,
    borderWidth: 1,
    borderColor: '#FECACA',
    padding: spacing.md,
    borderRadius: borderRadius.md,
    marginBottom: spacing.md,
  },
  missingDocsTitle: {
    fontSize: typography.fontSizes.xs,
    fontWeight: typography.fontWeights.bold,
    color: colors.secondary,
  },
  missingDocsList: {
    fontSize: 11,
    color: colors.secondary,
    marginTop: 2,
  },
  summaryCard: {
    padding: spacing.base,
    marginBottom: spacing.sm,
  },
  cardHeading: {
    fontSize: typography.fontSizes.sm,
    fontWeight: typography.fontWeights.bold,
    color: colors.text,
    marginBottom: spacing.sm,
  },
  gridRow: {
    flexDirection: 'row',
  },
  gridCol: {
    flex: 1,
  },
  colLabel: {
    fontSize: 10,
    color: colors.textMuted,
  },
  colVal: {
    fontSize: typography.fontSizes.xs,
    fontWeight: typography.fontWeights.semiBold,
    color: colors.text,
    marginTop: 2,
  },
  addressDisplay: {
    fontSize: typography.fontSizes.xs,
    color: colors.textSecondary,
    lineHeight: 18,
  },
  tabCard: {
    padding: spacing.base,
  },
  infoRow: {
    paddingVertical: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderLight,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  infoLabel: {
    fontSize: typography.fontSizes.xs,
    color: colors.textSecondary,
    flex: 1,
  },
  infoValue: {
    fontSize: typography.fontSizes.xs,
    fontWeight: typography.fontWeights.semiBold,
    color: colors.text,
    textAlign: 'right',
    flex: 1.5,
  },
  docHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  categorySection: {
    marginBottom: spacing.lg,
  },
  catHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.xs,
  },
  catTitle: {
    fontSize: typography.fontSizes.sm,
    fontWeight: typography.fontWeights.bold,
    color: colors.primaryDark,
  },
  catCount: {
    fontSize: 10,
    color: colors.textMuted,
  },
  docCard: {
    padding: spacing.md,
    marginBottom: spacing.xs,
  },
  docRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  docStatusIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  docSuccessBg: {
    backgroundColor: colors.lightGreen,
  },
  docPendingBg: {
    backgroundColor: colors.pendingLight,
  },
  docName: {
    fontSize: typography.fontSizes.xs,
    fontWeight: typography.fontWeights.bold,
    color: colors.text,
  },
  requiredStar: {
    fontSize: 10,
    color: colors.pending,
    fontWeight: typography.fontWeights.bold,
  },
  docMeta: {
    fontSize: 10,
    color: colors.textSecondary,
    marginTop: 2,
  },
  docFile: {
    fontSize: 10,
    color: colors.textMuted,
    marginTop: 1,
  },
  docMissingText: {
    fontSize: 10,
    color: colors.pending,
    marginTop: 2,
  },
  docActionButtons: {
    flexDirection: 'row',
    gap: 6,
  },
  docIconBtn: {
    padding: 6,
    borderRadius: borderRadius.sm,
    backgroundColor: '#F0F3F1',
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
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  modalHeading: {
    fontSize: typography.fontSizes.lg,
    fontWeight: typography.fontWeights.bold,
    color: colors.text,
  },
  modalSubheading: {
    fontSize: typography.fontSizes.xs,
    color: colors.textSecondary,
    marginBottom: spacing.sm,
  },
  typeScrollView: {
    marginVertical: spacing.sm,
  },
  typeSelectChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: borderRadius.full,
    backgroundColor: '#F0F3F1',
    marginRight: 8,
  },
  typeSelectChipActive: {
    backgroundColor: colors.primary,
  },
  typeSelectChipText: {
    fontSize: typography.fontSizes.xs,
    color: colors.textSecondary,
  },
  typeSelectChipTextActive: {
    color: colors.white,
    fontWeight: typography.fontWeights.bold,
  },
  uploadOptions: {
    gap: spacing.sm,
    marginTop: spacing.md,
  },
  uploadOptionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: spacing.md,
    borderRadius: borderRadius.md,
    borderWidth: 1,
    borderColor: colors.borderLight,
  },
  uploadIconCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.md,
  },
  uploadOptionTitle: {
    fontSize: typography.fontSizes.sm,
    fontWeight: typography.fontWeights.bold,
    color: colors.text,
  },
  uploadOptionSub: {
    fontSize: 11,
    color: colors.textSecondary,
    marginTop: 2,
  },
  uploadProgressBox: {
    padding: spacing.xl,
    alignItems: 'center',
  },
  modalButtonRow: {
    flexDirection: 'row',
    marginTop: spacing.lg,
  },
  errorContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xl,
  },
  errorTitle: {
    fontSize: typography.fontSizes.lg,
    fontWeight: typography.fontWeights.bold,
    color: colors.error,
    marginVertical: spacing.md,
  },
});
