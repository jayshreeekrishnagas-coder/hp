import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as DocumentPicker from 'expo-document-picker';
import { colors, typography, spacing, borderRadius } from '../theme';
import { Header, Card, Button, Badge } from '../components';
import { ImportService, ImportPreviewRow } from '../services/import.service';
import { getErrorMessage } from '../utils/errorHelper';
import { showAlert } from '../utils/alertHelper';

interface ExcelImportScreenProps {
  navigation: any;
}

export const ExcelImportScreen: React.FC<ExcelImportScreenProps> = ({ navigation }) => {
  const [selectedFile, setSelectedFile] = useState<any>(null);
  const [columns, setColumns] = useState<string[]>([]);
  const [totalRows, setTotalRows] = useState(0);
  const [previewRows, setPreviewRows] = useState<ImportPreviewRow[]>([]);
  const [duplicateCount, setDuplicateCount] = useState(0);
  const [validCount, setValidCount] = useState(0);

  // Field Mappings
  const [nameCol, setNameCol] = useState('');
  const [mobileCol, setMobileCol] = useState('');
  const [connCol, setConnCol] = useState('');
  const [cityCol, setCityCol] = useState('');

  // States
  const [inspecting, setInspecting] = useState(false);
  const [importing, setImporting] = useState(false);
  const [importResult, setImportResult] = useState<any>(null);

  // Pick Excel File
  const handlePickFile = async () => {
    try {
      const res = await DocumentPicker.getDocumentAsync({
        type: [
          'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
          'application/vnd.ms-excel',
        ],
        copyToCacheDirectory: true,
      });

      if (res.canceled || !res.assets[0]) return;

      const file = res.assets[0];
      setSelectedFile(file);
      setImportResult(null);

      // Inspect file
      setInspecting(true);
      const formData = new FormData();
      formData.append('file', {
        uri: file.uri,
        name: file.name,
        type: file.mimeType || 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      } as any);

      const inspectRes = await ImportService.previewExcel(formData);

      if (inspectRes.success) {
        setColumns(inspectRes.columns || []);
        setTotalRows(inspectRes.totalRows || 0);

        // Auto-detect matching headers
        inspectRes.columns.forEach((c) => {
          const lower = c.toLowerCase();
          if (lower.includes('name') || lower.includes('customer')) setNameCol(c);
          else if (lower.includes('mob') || lower.includes('phone') || lower.includes('contact'))
            setMobileCol(c);
          else if (
            lower.includes('conn') ||
            lower.includes('lpg') ||
            lower.includes('gas') ||
            lower.includes('id')
          )
            setConnCol(c);
          else if (lower.includes('city') || lower.includes('village')) setCityCol(c);
        });
      }
    } catch (err: any) {
      showAlert('Inspection Error', getErrorMessage(err, 'Failed to inspect Excel file. Please ensure it is a valid .xlsx workbook.'));
    } finally {
      setInspecting(false);
    }
  };

  // Preview with mapped columns
  const handlePreviewMapped = async () => {
    if (!selectedFile) {
      showAlert('Excel File Required', 'Please select an Excel (.xlsx) file first in Step 1.');
      return;
    }

    const missing: string[] = [];
    if (!nameCol) missing.push('Full Name column');
    if (!mobileCol) missing.push('Mobile Number column');
    if (!connCol) missing.push('Gas Connection Number column');

    if (missing.length > 0) {
      showAlert(
        'Column Mapping Incomplete',
        `Please map the following required columns before generating preview:\n\n• ${missing.join('\n• ')}`
      );
      return;
    }

    try {
      setInspecting(true);
      const formData = new FormData();
      formData.append('file', {
        uri: selectedFile.uri,
        name: selectedFile.name,
        type: selectedFile.mimeType || 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      } as any);

      const mapping = {
        fullName: nameCol,
        mobileNumber: mobileCol,
        connectionNumber: connCol,
        villageCity: cityCol || undefined,
      };

      formData.append('mapping', JSON.stringify(mapping));

      const res = await ImportService.previewExcel(formData);
      if (res.success && res.preview) {
        setPreviewRows(res.preview.previewRows || []);
        setDuplicateCount(res.preview.duplicateCount || 0);
        setValidCount(res.preview.validCount || 0);
      }
    } catch (err: any) {
      showAlert('Preview Failed', getErrorMessage(err, 'Failed to generate preview from the selected Excel file.'));
    } finally {
      setInspecting(false);
    }
  };

  // Execute Import
  const handleConfirmImport = async () => {
    if (!selectedFile) {
      showAlert('Excel File Required', 'Please select an Excel (.xlsx) file first in Step 1.');
      return;
    }

    const missing: string[] = [];
    if (!nameCol) missing.push('Full Name column');
    if (!mobileCol) missing.push('Mobile Number column');
    if (!connCol) missing.push('Gas Connection Number column');

    if (missing.length > 0) {
      showAlert(
        'Column Mapping Incomplete',
        `Please map the following required columns before importing:\n\n• ${missing.join('\n• ')}`
      );
      return;
    }

    try {
      setImporting(true);
      const formData = new FormData();
      formData.append('file', {
        uri: selectedFile.uri,
        name: selectedFile.name,
        type: selectedFile.mimeType || 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      } as any);

      const mapping = {
        fullName: nameCol,
        mobileNumber: mobileCol,
        connectionNumber: connCol,
        villageCity: cityCol || undefined,
      };

      formData.append('mapping', JSON.stringify(mapping));

      const res = await ImportService.confirmImport(formData);
      if (res.success) {
        setImportResult(res.job);
        showAlert(
          'Import Completed',
          `Successfully imported ${res.job.successfulRows} customer records! Customer IDs generated from SKG-10001 onwards.`
        );
      }
    } catch (err: any) {
      showAlert('Import Failed', getErrorMessage(err, 'Import execution failed. Please verify the spreadsheet and try again.'));
    } finally {
      setImporting(false);
    }
  };

  return (
    <View style={styles.container}>
      <Header
        title="Excel Batch Import"
        subtitle="Migrate ~8,000 existing customer records"
        showBack
        onBack={() => navigation.goBack()}
      />

      <ScrollView contentContainerStyle={styles.scrollContent}>
        {/* STEP 1: Select File */}
        <Card style={styles.card}>
          <Text style={styles.stepTitle}>Step 1: Choose Excel File (.xlsx)</Text>
          <Text style={styles.stepDesc}>
            Select your agency's existing customer Excel workbook.
          </Text>

          <TouchableOpacity
            style={styles.filePickerBox}
            activeOpacity={0.8}
            onPress={handlePickFile}
          >
            <Ionicons name="document-text-outline" size={36} color={colors.primary} />
            <Text style={styles.pickerTitle}>
              {selectedFile ? selectedFile.name : 'Tap to select .xlsx file'}
            </Text>
            <Text style={styles.pickerSub}>
              {selectedFile
                ? `${Math.round(selectedFile.size / 1024)} KB • ${totalRows} rows detected`
                : 'Supports Microsoft Excel (.xlsx)'}
            </Text>
          </TouchableOpacity>
        </Card>

        {/* STEP 2: Map Columns */}
        {columns.length > 0 && (
          <Card style={styles.card}>
            <Text style={styles.stepTitle}>Step 2: Map Excel Columns</Text>
            <Text style={styles.stepDesc}>
              Select which column in your Excel matches each application field.
            </Text>

            {/* Field: Full Name */}
            <Text style={styles.mapLabel}>Customer Name *</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.pillScroll}>
              {columns.map((c) => (
                <TouchableOpacity
                  key={`name_${c}`}
                  style={[styles.colPill, nameCol === c && styles.colPillActive]}
                  onPress={() => setNameCol(c)}
                >
                  <Text style={[styles.colPillText, nameCol === c && styles.colPillTextActive]}>
                    {c}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>

            {/* Field: Mobile Number */}
            <Text style={styles.mapLabel}>Mobile Number *</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.pillScroll}>
              {columns.map((c) => (
                <TouchableOpacity
                  key={`mob_${c}`}
                  style={[styles.colPill, mobileCol === c && styles.colPillActive]}
                  onPress={() => setMobileCol(c)}
                >
                  <Text style={[styles.colPillText, mobileCol === c && styles.colPillTextActive]}>
                    {c}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>

            {/* Field: Connection Number */}
            <Text style={styles.mapLabel}>Gas Connection Number *</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.pillScroll}>
              {columns.map((c) => (
                <TouchableOpacity
                  key={`conn_${c}`}
                  style={[styles.colPill, connCol === c && styles.colPillActive]}
                  onPress={() => setConnCol(c)}
                >
                  <Text style={[styles.colPillText, connCol === c && styles.colPillTextActive]}>
                    {c}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>

            {/* Field: City */}
            <Text style={styles.mapLabel}>Village / City</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.pillScroll}>
              {columns.map((c) => (
                <TouchableOpacity
                  key={`city_${c}`}
                  style={[styles.colPill, cityCol === c && styles.colPillActive]}
                  onPress={() => setCityCol(c)}
                >
                  <Text style={[styles.colPillText, cityCol === c && styles.colPillTextActive]}>
                    {c}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>

            <Button
              title="Preview Mapped Data (First 20 Rows)"
              variant="secondary"
              size="md"
              loading={inspecting}
              onPress={handlePreviewMapped}
              style={{ marginTop: spacing.md }}
            />
          </Card>
        )}

        {/* STEP 3: Preview Rows */}
        {previewRows.length > 0 && (
          <Card style={styles.card}>
            <View style={styles.previewHeader}>
              <Text style={styles.stepTitle}>Step 3: Preview & Validation</Text>
              <Badge
                label={`${validCount} Valid • ${duplicateCount} Duplicates`}
                variant={duplicateCount > 0 ? 'pending' : 'success'}
                size="sm"
              />
            </View>

            <Text style={styles.stepDesc}>
              Showing first {previewRows.length} rows. Verifying format, uniqueness and data integrity.
            </Text>

            {previewRows.map((row) => (
              <View key={row.rowNumber} style={styles.previewRow}>
                <View style={styles.rowNumberBox}>
                  <Text style={styles.rowNumberText}>#{row.rowNumber}</Text>
                </View>
                <View style={{ flex: 1, marginLeft: spacing.sm }}>
                  <Text style={styles.previewName}>{row.mappedData.fullName}</Text>
                  <Text style={styles.previewMeta}>
                    Conn: {row.mappedData.connectionNumber} • Mob: {row.mappedData.mobileNumber}
                  </Text>
                  {row.errors.length > 0 && (
                    <Text style={styles.previewError}>{row.errors.join(', ')}</Text>
                  )}
                </View>
                <Ionicons
                  name={row.isValid ? 'checkmark-circle' : 'alert-circle'}
                  size={20}
                  color={row.isValid ? colors.success : colors.error}
                />
              </View>
            ))}

            {/* Confirm Execution Button */}
            <Button
              title={`Execute Batch Import (${totalRows} Records)`}
              variant="primary"
              size="lg"
              loading={importing}
              onPress={handleConfirmImport}
              style={{ marginTop: spacing.base }}
            />
          </Card>
        )}

        {/* STEP 4: Import Results */}
        {importResult && (
          <Card style={styles.resultCard}>
            <View style={styles.successIconBox}>
              <Ionicons name="checkmark-circle" size={48} color={colors.success} />
            </View>
            <Text style={styles.resultTitle}>Batch Import Completed!</Text>
            <Text style={styles.resultSummary}>{importResult.summary}</Text>

            <View style={styles.statsRow}>
              <View style={styles.statBox}>
                <Text style={styles.statNum}>{importResult.successfulRows}</Text>
                <Text style={styles.statLabel}>Imported</Text>
              </View>
              <View style={styles.statBox}>
                <Text style={[styles.statNum, { color: colors.pending }]}>
                  {importResult.duplicateRows}
                </Text>
                <Text style={styles.statLabel}>Duplicates</Text>
              </View>
              <View style={styles.statBox}>
                <Text style={[styles.statNum, { color: colors.error }]}>
                  {importResult.failedRows}
                </Text>
                <Text style={styles.statLabel}>Failed</Text>
              </View>
            </View>

            <Button
              title="View Customer List"
              variant="primary"
              size="md"
              onPress={() => navigation.navigate('CustomersTab')}
              style={{ marginTop: spacing.md }}
            />
          </Card>
        )}
      </ScrollView>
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
  stepTitle: {
    fontSize: typography.fontSizes.md,
    fontWeight: typography.fontWeights.bold,
    color: colors.text,
  },
  stepDesc: {
    fontSize: typography.fontSizes.xs,
    color: colors.textSecondary,
    marginTop: 2,
    marginBottom: spacing.md,
  },
  filePickerBox: {
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: colors.primary,
    borderRadius: borderRadius.md,
    backgroundColor: colors.lightGreen,
    padding: spacing.xl,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pickerTitle: {
    fontSize: typography.fontSizes.sm,
    fontWeight: typography.fontWeights.bold,
    color: colors.primaryDark,
    marginTop: spacing.sm,
  },
  pickerSub: {
    fontSize: 11,
    color: colors.textSecondary,
    marginTop: 2,
  },
  mapLabel: {
    fontSize: typography.fontSizes.xs,
    fontWeight: typography.fontWeights.bold,
    color: colors.text,
    marginTop: spacing.sm,
    marginBottom: 4,
  },
  pillScroll: {
    flexDirection: 'row',
    marginBottom: spacing.xs,
  },
  colPill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: borderRadius.full,
    backgroundColor: '#F0F3F1',
    marginRight: 6,
    borderWidth: 1,
    borderColor: colors.borderLight,
  },
  colPillActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  colPillText: {
    fontSize: 11,
    color: colors.textSecondary,
  },
  colPillTextActive: {
    color: colors.white,
    fontWeight: typography.fontWeights.bold,
  },
  previewHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  previewRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderLight,
  },
  rowNumberBox: {
    width: 32,
    alignItems: 'center',
  },
  rowNumberText: {
    fontSize: 10,
    fontWeight: typography.fontWeights.bold,
    color: colors.textMuted,
  },
  previewName: {
    fontSize: typography.fontSizes.xs,
    fontWeight: typography.fontWeights.bold,
    color: colors.text,
  },
  previewMeta: {
    fontSize: 10,
    color: colors.textSecondary,
    marginTop: 1,
  },
  previewError: {
    fontSize: 10,
    color: colors.error,
    fontWeight: typography.fontWeights.medium,
    marginTop: 1,
  },
  resultCard: {
    padding: spacing.xl,
    alignItems: 'center',
    backgroundColor: '#FAFDFB',
    borderColor: colors.primary,
  },
  successIconBox: {
    marginBottom: spacing.sm,
  },
  resultTitle: {
    fontSize: typography.fontSizes.lg,
    fontWeight: typography.fontWeights.bold,
    color: colors.primaryDark,
  },
  resultSummary: {
    fontSize: typography.fontSizes.xs,
    color: colors.textSecondary,
    textAlign: 'center',
    marginTop: 4,
    marginBottom: spacing.base,
  },
  statsRow: {
    flexDirection: 'row',
    width: '100%',
    justifyContent: 'space-around',
    paddingVertical: spacing.md,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: colors.borderLight,
  },
  statBox: {
    alignItems: 'center',
  },
  statNum: {
    fontSize: typography.fontSizes.xl,
    fontWeight: typography.fontWeights.bold,
    color: colors.success,
  },
  statLabel: {
    fontSize: 11,
    color: colors.textSecondary,
    marginTop: 2,
  },
});
