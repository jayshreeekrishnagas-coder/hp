import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  TouchableOpacity,
  Image,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { colors, typography, spacing, borderRadius } from '../theme';
import { Header, Input, Button, Card } from '../components';
import { CustomerService } from '../services/customer.service';
import { DocumentService } from '../services/document.service';
import { getErrorMessage } from '../utils/errorHelper';
import { showAlert } from '../utils/alertHelper';

interface AddCustomerScreenProps {
  navigation: any;
}

export const AddCustomerScreen: React.FC<AddCustomerScreenProps> = ({ navigation }) => {
  const [loading, setLoading] = useState(false);

  // 1. Personal Details
  const [fullName, setFullName] = useState('');
  const [mobileNumber, setMobileNumber] = useState('');
  const [alternateMobileNumber, setAlternateMobileNumber] = useState('');
  const [dateOfBirth, setDateOfBirth] = useState('');
  const [gender, setGender] = useState<'Male' | 'Female' | 'Other' | null>(null);
  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const [photoMeta, setPhotoMeta] = useState<{
    fileName?: string;
    mimeType?: string;
    fileSize?: number;
  } | null>(null);

  // 2. Address
  const [houseNumber, setHouseNumber] = useState('');
  const [streetLocality, setStreetLocality] = useState('');
  const [villageCity, setVillageCity] = useState('');
  const [district, setDistrict] = useState('');
  const [state, setState] = useState('');
  const [pinCode, setPinCode] = useState('');

  // 3. Gas Connection Details
  const [connectionNumber, setConnectionNumber] = useState('');
  const [consumerNumber, setConsumerNumber] = useState('');
  const [connectionType, setConnectionType] = useState('Domestic 14.2kg');
  const [connectionStatus, setConnectionStatus] = useState<'Active' | 'Pending Verification'>('Active');
  const [cylinderCount, setCylinderCount] = useState('1');
  const [regulatorCount, setRegulatorCount] = useState('1');
  const [agencyNotes, setAgencyNotes] = useState('');

  // Errors
  const [errors, setErrors] = useState<Record<string, string>>({});

  const connectionTypes = [
    'Domestic 14.2kg',
    'Commercial 19kg',
    'Ujjwala PMUY',
    '5kg Domestic',
  ];

  const pickImage = async (useCamera: boolean) => {
    try {
      let result;
      if (useCamera) {
        const { status } = await ImagePicker.requestCameraPermissionsAsync();
        if (status !== 'granted') {
          showAlert('Permission Denied', 'Camera permission is required to capture photos.');
          return;
        }
        result = await ImagePicker.launchCameraAsync({
          allowsEditing: true,
          aspect: [1, 1],
          quality: 0.7,
        });
      } else {
        const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (status !== 'granted') {
          showAlert('Permission Denied', 'Gallery permission is required to select photos.');
          return;
        }
        result = await ImagePicker.launchImageLibraryAsync({
          allowsEditing: true,
          aspect: [1, 1],
          quality: 0.7,
        });
      }

      if (!result.canceled && result.assets[0]) {
        const asset = result.assets[0];
        setPhotoUri(asset.uri);
        setPhotoMeta({
          fileName: asset.fileName || undefined,
          mimeType: asset.mimeType || undefined,
          fileSize: asset.fileSize || undefined,
        });
      }
    } catch (err: any) {
      console.warn('[ImagePicker] Error:', err);
      showAlert('Photo Selection Failed', getErrorMessage(err, 'Unable to select customer photograph.'));
    }
  };

  const validate = (): boolean => {
    const errs: Record<string, string> = {};
    const missing: string[] = [];

    if (!fullName.trim() || fullName.trim().length < 2) {
      errs.fullName = 'Full Name is required (minimum 2 characters)';
      missing.push('Full Customer Name (min 2 characters)');
    }

    if (!mobileNumber.trim() || !/^[0-9]{10}$/.test(mobileNumber.trim())) {
      errs.mobileNumber = 'Valid 10-digit mobile number is required';
      missing.push('Valid 10-digit Mobile Number');
    }

    if (alternateMobileNumber.trim() && !/^[0-9]{10}$/.test(alternateMobileNumber.trim())) {
      errs.alternateMobileNumber = 'Alternate mobile must be a valid 10-digit number';
      missing.push('Alternate Mobile Number (must be 10 digits)');
    }

    if (dateOfBirth.trim() && !/^\d{4}-\d{2}-\d{2}$/.test(dateOfBirth.trim())) {
      errs.dateOfBirth = 'Date of Birth must be in YYYY-MM-DD format (e.g. 1990-05-15)';
      missing.push('Valid Date of Birth format (YYYY-MM-DD)');
    }

    if (!villageCity.trim()) {
      errs.villageCity = 'Village / City is required';
      missing.push('Village / City');
    }

    if (!district.trim()) {
      errs.district = 'District is required';
      missing.push('District');
    }

    if (!state.trim()) {
      errs.state = 'State is required';
      missing.push('State');
    }

    if (!pinCode.trim() || pinCode.trim().length < 6) {
      errs.pinCode = 'Valid 6-digit PIN code is required';
      missing.push('6-digit PIN Code');
    }

    if (!connectionNumber.trim()) {
      errs.connectionNumber = 'Gas Connection Number is required';
      missing.push('Gas Connection Number');
    }

    setErrors(errs);

    if (missing.length > 0) {
      showAlert(
        'Required Fields Incomplete',
        `Please correct or fill the following required details:\n\n• ${missing.join('\n• ')}`
      );
      return false;
    }

    return true;
  };

  const handleSave = async () => {
    if (!validate()) {
      return;
    }

    try {
      setLoading(true);

      const payload = {
        fullName: fullName.trim(),
        mobileNumber: mobileNumber.trim(),
        alternateMobileNumber: alternateMobileNumber.trim() || undefined,
        gender: gender || undefined,
        dateOfBirth: dateOfBirth.trim() || undefined,
        address: {
          houseNumber: houseNumber.trim() || undefined,
          streetLocality: streetLocality.trim() || undefined,
          villageCity: villageCity.trim(),
          district: district.trim(),
          state: state.trim(),
          pinCode: pinCode.trim(),
          fullAddress: [
            houseNumber.trim(),
            streetLocality.trim(),
            villageCity.trim(),
            district.trim(),
            state.trim() ? `${state.trim()}${pinCode.trim() ? ' - ' + pinCode.trim() : ''}` : pinCode.trim(),
          ]
            .filter(Boolean)
            .join(', '),
        },
        gasConnectionDetails: {
          connectionNumber: connectionNumber.trim(),
          consumerNumber: consumerNumber.trim() || undefined,
          connectionType,
          connectionStatus,
          cylinderCount: parseInt(cylinderCount) || 1,
          regulatorCount: parseInt(regulatorCount) || 1,
          agencyNotes: agencyNotes.trim() || undefined,
        },
        status: connectionStatus === 'Active' ? 'Active' : 'Pending KYC',
      };

      const res = await CustomerService.createCustomer(payload);

      if (res.success) {
        let photoUploadError: string | null = null;

        if (photoUri) {
          try {
            await DocumentService.uploadFileFromUri({
              customerId: res.customer.customerId,
              documentType: 'Profile Photograph',
              category: 'profile',
              fileUri: photoUri,
              originalFileName: photoMeta?.fileName,
              mimeType: photoMeta?.mimeType,
              fileSize: photoMeta?.fileSize,
            });
          } catch (photoErr: any) {
            console.warn('[AddCustomer] Profile photo upload failed:', photoErr);
            photoUploadError = getErrorMessage(photoErr, 'Failed to upload photograph to cloud storage.');
          }
        }

        const successMessage = photoUploadError
          ? `Customer ${res.customer.fullName} registered with ID: ${res.customer.customerId}, but profile photograph upload failed:\n\n${photoUploadError}\n\nYou can retry uploading the photo from the Customer Profile screen.`
          : `Customer ${res.customer.fullName} registered successfully with ID: ${res.customer.customerId}${
              photoUri ? ' with photograph uploaded to Cloudflare R2' : ''
            }. You can now upload KYC documents anytime.`;

        showAlert(
          photoUploadError ? 'Customer Registered (Photo Pending)' : 'Customer Registered',
          successMessage,
          [
            {
              text: 'View Profile & Upload Docs',
              onPress: () =>
                navigation.replace('CustomerProfile', { customerId: res.customer.customerId }),
            },
            {
              text: 'Back to Customers',
              onPress: () => navigation.goBack(),
            },
          ]
        );
      }
    } catch (err: any) {
      const msg = getErrorMessage(err, 'Failed to register customer record.');
      showAlert('Registration Failed', msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <Header
        title="Add New Customer"
        subtitle="Step 1 of 2: Customer Record"
        showBack
        onBack={() => navigation.goBack()}
      />

      <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
        {/* Banner */}
        <View style={styles.banner}>
          <Ionicons name="information-circle-outline" size={20} color={colors.primaryDark} />
          <Text style={styles.bannerText}>
            Customer ID will be auto-generated atomically on the server (format: SKG-1000x).
            Documents can be uploaded now or later.
          </Text>
        </View>

        {/* SECTION 1: Personal Details */}
        <Card style={styles.card}>
          <View style={styles.sectionHeader}>
            <View style={styles.sectionIcon}>
              <Ionicons name="person" size={18} color={colors.primary} />
            </View>
            <Text style={styles.sectionTitle}>1. Personal Details</Text>
          </View>

          {/* Photo upload row */}
          <View style={styles.photoContainer}>
            <View style={styles.photoBox}>
              {photoUri ? (
                <Image source={{ uri: photoUri }} style={styles.photoPreview} />
              ) : (
                <Ionicons name="person-outline" size={38} color={colors.textMuted} />
              )}
            </View>
            <View style={styles.photoActions}>
              <Text style={styles.photoLabel}>Customer Photograph</Text>
              <Text style={styles.photoSub}>Optional. Passport-style photo for identity</Text>
              <View style={styles.photoButtonRow}>
                <TouchableOpacity
                  style={styles.photoBtn}
                  onPress={() => pickImage(true)}
                  activeOpacity={0.7}
                >
                  <Ionicons name="camera" size={16} color={colors.primary} />
                  <Text style={styles.photoBtnText}>Camera</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.photoBtn}
                  onPress={() => pickImage(false)}
                  activeOpacity={0.7}
                >
                  <Ionicons name="images" size={16} color={colors.primary} />
                  <Text style={styles.photoBtnText}>Gallery</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>

          <Input
            label="Full Customer Name *"
            placeholder="e.g. Rameshwar Patidar"
            value={fullName}
            onChangeText={setFullName}
            error={errors.fullName}
          />

          <Input
            label="Mobile Number (10 digits) *"
            placeholder="e.g. 9826012345"
            keyboardType="phone-pad"
            maxLength={10}
            value={mobileNumber}
            onChangeText={setMobileNumber}
            error={errors.mobileNumber}
          />

          <Input
            label="Alternate Mobile Number (Optional)"
            placeholder="e.g. 9425012345"
            keyboardType="phone-pad"
            maxLength={10}
            value={alternateMobileNumber}
            onChangeText={setAlternateMobileNumber}
            error={errors.alternateMobileNumber}
          />

          {/* Gender Selector */}
          <Text style={styles.fieldLabel}>Gender</Text>
          <View style={styles.radioGroup}>
            {(['Male', 'Female', 'Other'] as const).map((g) => (
              <TouchableOpacity
                key={g}
                style={[styles.radioItem, gender === g && styles.radioItemActive]}
                onPress={() => setGender(gender === g ? null : g)}
              >
                <Ionicons
                  name={gender === g ? 'radio-button-on' : 'radio-button-off'}
                  size={16}
                  color={gender === g ? colors.primary : colors.textSecondary}
                />
                <Text style={[styles.radioText, gender === g && styles.radioTextActive]}>{g}</Text>
              </TouchableOpacity>
            ))}
          </View>

          <Input
            label="Date of Birth (YYYY-MM-DD, Optional)"
            placeholder="e.g. 1985-06-15"
            value={dateOfBirth}
            onChangeText={setDateOfBirth}
            error={errors.dateOfBirth}
          />
        </Card>

        {/* SECTION 2: Address */}
        <Card style={styles.card}>
          <View style={styles.sectionHeader}>
            <View style={styles.sectionIcon}>
              <Ionicons name="location" size={18} color={colors.primary} />
            </View>
            <Text style={styles.sectionTitle}>2. Address Information</Text>
          </View>

          <Input
            label="House Number / Plot / Flat (Optional)"
            placeholder="e.g. 124, Ward 4"
            value={houseNumber}
            onChangeText={setHouseNumber}
          />

          <Input
            label="Street / Locality / Landmark (Optional)"
            placeholder="e.g. Near Ram Mandir, Station Road"
            value={streetLocality}
            onChangeText={setStreetLocality}
          />

          <View style={styles.row}>
            <View style={{ flex: 1, marginRight: spacing.sm }}>
              <Input
                label="Village / City *"
                placeholder="e.g. Indore"
                value={villageCity}
                onChangeText={setVillageCity}
                error={errors.villageCity}
              />
            </View>
            <View style={{ flex: 1 }}>
              <Input
                label="District *"
                placeholder="e.g. Indore"
                value={district}
                onChangeText={setDistrict}
                error={errors.district}
              />
            </View>
          </View>

          <View style={styles.row}>
            <View style={{ flex: 1, marginRight: spacing.sm }}>
              <Input
                label="State *"
                placeholder="e.g. Madhya Pradesh"
                value={state}
                onChangeText={setState}
                error={errors.state}
              />
            </View>
            <View style={{ flex: 1 }}>
              <Input
                label="PIN Code (6 digits) *"
                placeholder="e.g. 452001"
                keyboardType="numeric"
                maxLength={6}
                value={pinCode}
                onChangeText={setPinCode}
                error={errors.pinCode}
              />
            </View>
          </View>
        </Card>

        {/* SECTION 3: Gas Connection Details */}
        <Card style={styles.card}>
          <View style={styles.sectionHeader}>
            <View style={styles.sectionIcon}>
              <Ionicons name="flame" size={18} color={colors.primary} />
            </View>
            <Text style={styles.sectionTitle}>3. Gas Connection Details</Text>
          </View>

          <Input
            label="Gas Connection Number *"
            placeholder="e.g. GAS-IND-90112"
            autoCapitalize="characters"
            value={connectionNumber}
            onChangeText={setConnectionNumber}
            error={errors.connectionNumber}
          />

          <Input
            label="Consumer Number (Optional)"
            placeholder="e.g. CON-45129"
            autoCapitalize="characters"
            value={consumerNumber}
            onChangeText={setConsumerNumber}
          />

          <Text style={styles.fieldLabel}>Connection Type *</Text>
          <View style={styles.typeChipsRow}>
            {connectionTypes.map((type) => (
              <TouchableOpacity
                key={type}
                style={[styles.typeChip, connectionType === type && styles.typeChipActive]}
                onPress={() => setConnectionType(type)}
              >
                <Text
                  style={[
                    styles.typeChipText,
                    connectionType === type && styles.typeChipTextActive,
                  ]}
                >
                  {type}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          <View style={styles.row}>
            <View style={{ flex: 1, marginRight: spacing.sm }}>
              <Input
                label="Cylinders"
                keyboardType="numeric"
                value={cylinderCount}
                onChangeText={setCylinderCount}
              />
            </View>
            <View style={{ flex: 1 }}>
              <Input
                label="Regulators"
                keyboardType="numeric"
                value={regulatorCount}
                onChangeText={setRegulatorCount}
              />
            </View>
          </View>

          <Input
            label="Agency Notes (Optional)"
            placeholder="Any specific delivery instructions or notes"
            multiline
            numberOfLines={2}
            value={agencyNotes}
            onChangeText={setAgencyNotes}
          />
        </Card>

        {/* Save Button */}
        <Button
          title="Save Customer Record"
          onPress={handleSave}
          loading={loading}
          variant="primary"
          size="lg"
          style={styles.submitBtn}
        />
      </ScrollView>
    </KeyboardAvoidingView>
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
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.lightBlue,
    borderWidth: 1,
    borderColor: '#BFDBFE',
    padding: spacing.md,
    borderRadius: borderRadius.md,
    marginBottom: spacing.md,
  },
  bannerText: {
    fontSize: typography.fontSizes.xs,
    color: colors.primary,
    marginLeft: 8,
    flex: 1,
    lineHeight: 16,
    fontWeight: typography.fontWeights.medium,
  },
  card: {
    padding: spacing.base,
    marginBottom: spacing.md,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.base,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderLight,
    paddingBottom: spacing.sm,
  },
  sectionIcon: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: colors.lightGreen,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.sm,
  },
  sectionTitle: {
    fontSize: typography.fontSizes.md,
    fontWeight: typography.fontWeights.bold,
    color: colors.text,
  },
  photoContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.base,
    backgroundColor: '#FAFDFB',
    padding: spacing.md,
    borderRadius: borderRadius.md,
    borderWidth: 1,
    borderColor: colors.borderLight,
  },
  photoBox: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: '#EAF0EC',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  photoPreview: {
    width: '100%',
    height: '100%',
  },
  photoActions: {
    flex: 1,
    marginLeft: spacing.md,
  },
  photoLabel: {
    fontSize: typography.fontSizes.sm,
    fontWeight: typography.fontWeights.bold,
    color: colors.text,
  },
  photoSub: {
    fontSize: 11,
    color: colors.textSecondary,
    marginBottom: 6,
  },
  photoButtonRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  photoBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.lightGreen,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: borderRadius.sm,
  },
  photoBtnText: {
    fontSize: typography.fontSizes.xs,
    fontWeight: typography.fontWeights.semiBold,
    color: colors.primaryDark,
    marginLeft: 4,
  },
  fieldLabel: {
    fontSize: typography.fontSizes.sm,
    fontWeight: typography.fontWeights.medium,
    color: colors.text,
    marginBottom: spacing.xs,
  },
  radioGroup: {
    flexDirection: 'row',
    marginBottom: spacing.md,
    gap: spacing.md,
  },
  radioItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: borderRadius.sm,
    backgroundColor: '#F0F3F1',
  },
  radioItemActive: {
    backgroundColor: colors.lightGreen,
  },
  radioText: {
    fontSize: typography.fontSizes.sm,
    color: colors.textSecondary,
    marginLeft: 4,
  },
  radioTextActive: {
    color: colors.primaryDark,
    fontWeight: typography.fontWeights.bold,
  },
  row: {
    flexDirection: 'row',
  },
  typeChipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: spacing.md,
  },
  typeChip: {
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: borderRadius.md,
    backgroundColor: '#F0F3F1',
    borderWidth: 1,
    borderColor: colors.borderLight,
  },
  typeChipActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  typeChipText: {
    fontSize: typography.fontSizes.xs,
    color: colors.textSecondary,
  },
  typeChipTextActive: {
    color: colors.white,
    fontWeight: typography.fontWeights.bold,
  },
  submitBtn: {
    marginTop: spacing.sm,
  },
});
