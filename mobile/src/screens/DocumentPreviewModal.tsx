import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Image,
  TouchableOpacity,
  Share,
  ActivityIndicator,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as FileSystem from 'expo-file-system';
import { colors, typography, spacing, borderRadius } from '../theme';
import { Header, Button } from '../components';
import { showAlert } from '../utils/alertHelper';

interface DocumentPreviewModalProps {
  route: any;
  navigation: any;
}

export const DocumentPreviewModal: React.FC<DocumentPreviewModalProps> = ({
  route,
  navigation,
}) => {
  const { title, fileName, mimeType, viewUrl } = route.params;
  const [downloading, setDownloading] = useState(false);
  const isImage = mimeType?.startsWith('image/') || fileName?.match(/\.(jpg|jpeg|png)$/i);

  const handleShare = async () => {
    try {
      await Share.share({
        title,
        message: `Shree Krishna Gas Agency - ${title}: ${viewUrl}`,
        url: viewUrl,
      });
    } catch (err: any) {
      showAlert('Share Failed', err.message);
    }
  };

  const handleDownload = async () => {
    if (Platform.OS === 'web') {
      window.open(viewUrl, '_blank');
      return;
    }

    try {
      setDownloading(true);
      const downloadDest = `${FileSystem.documentDirectory}${fileName || 'document.pdf'}`;
      const downloadResult = await FileSystem.downloadAsync(viewUrl, downloadDest);

      showAlert(
        'Downloaded Successfully',
        `File saved to device storage: ${downloadResult.uri}`
      );
    } catch (err: any) {
      showAlert('Download Failed', err.message || 'Unable to download file.');
    } finally {
      setDownloading(false);
    }
  };

  return (
    <View style={styles.container}>
      <Header
        title={title || 'Document Preview'}
        subtitle={fileName}
        showBack
        onBack={() => navigation.goBack()}
        rightAction={
          <View style={{ flexDirection: 'row', gap: 6 }}>
            <TouchableOpacity style={styles.headerBtn} onPress={handleShare}>
              <Ionicons name="share-social-outline" size={18} color={colors.white} />
            </TouchableOpacity>
            <TouchableOpacity style={styles.headerBtn} onPress={handleDownload}>
              <Ionicons name="download-outline" size={18} color={colors.white} />
            </TouchableOpacity>
          </View>
        }
      />

      <View style={styles.content}>
        {isImage ? (
          <View style={styles.imageContainer}>
            <Image
              source={{ uri: viewUrl }}
              style={styles.image}
              resizeMode="contain"
            />
          </View>
        ) : (
          <View style={styles.pdfContainer}>
            <View style={styles.pdfIconCircle}>
              <Ionicons name="document-text" size={64} color={colors.primary} />
            </View>
            <Text style={styles.pdfTitle}>{title}</Text>
            <Text style={styles.pdfFilename}>{fileName}</Text>
            <Text style={styles.pdfNote}>
              PDF Document stored securely in private agency vault.
            </Text>

            <View style={styles.pdfActionRow}>
              <Button
                title="Download PDF"
                variant="primary"
                size="md"
                loading={downloading}
                icon={<Ionicons name="download-outline" size={18} color={colors.white} />}
                onPress={handleDownload}
                style={{ flex: 1, marginRight: spacing.sm }}
              />
              <Button
                title="Share Link"
                variant="secondary"
                size="md"
                icon={<Ionicons name="share-social-outline" size={18} color={colors.primaryDark} />}
                onPress={handleShare}
                style={{ flex: 1 }}
              />
            </View>
          </View>
        )}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#1A201C',
  },
  headerBtn: {
    padding: 6,
    backgroundColor: colors.primaryDark,
    borderRadius: borderRadius.md,
  },
  content: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.base,
  },
  imageContainer: {
    width: '100%',
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  image: {
    width: '100%',
    height: '100%',
  },
  pdfContainer: {
    backgroundColor: colors.white,
    padding: spacing.xl,
    borderRadius: borderRadius.lg,
    alignItems: 'center',
    width: '100%',
    maxWidth: 380,
  },
  pdfIconCircle: {
    width: 96,
    height: 96,
    borderRadius: 48,
    backgroundColor: colors.lightGreen,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.md,
  },
  pdfTitle: {
    fontSize: typography.fontSizes.lg,
    fontWeight: typography.fontWeights.bold,
    color: colors.text,
    textAlign: 'center',
  },
  pdfFilename: {
    fontSize: typography.fontSizes.xs,
    color: colors.textSecondary,
    marginTop: 4,
  },
  pdfNote: {
    fontSize: typography.fontSizes.xs,
    color: colors.textMuted,
    textAlign: 'center',
    marginTop: spacing.sm,
    marginBottom: spacing.xl,
  },
  pdfActionRow: {
    flexDirection: 'row',
    width: '100%',
  },
});
