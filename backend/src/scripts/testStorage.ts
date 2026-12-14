import { HeadBucketCommand } from '@aws-sdk/client-s3';
import {
  isMockS3,
  isR2Storage,
  resolvedS3Endpoint,
  resolvedS3Region,
  s3Client,
} from '../config/aws';
import { env } from '../config/env';
import { S3Service } from '../services/s3.service';

async function runStorageDiagnostic() {
  console.log('=== Object Storage Diagnostic (S3 / Cloudflare R2) ===');
  console.log(`Provider        : ${isR2Storage ? 'Cloudflare R2' : 'AWS S3 / Custom S3'}`);
  console.log(`Bucket          : ${env.AWS_S3_BUCKET}`);
  console.log(`Region          : ${resolvedS3Region}`);
  console.log(`Endpoint        : ${resolvedS3Endpoint || '(Default AWS S3)'}`);
  console.log(`Mode            : ${isMockS3 ? 'MOCK (placeholder/missing credentials)' : 'LIVE'}`);

  if (env.AWS_S3_ENDPOINT && env.AWS_S3_ENDPOINT.trim().endsWith(`/${env.AWS_S3_BUCKET}`)) {
    console.warn(
      `[Warning] AWS_S3_ENDPOINT in .env includes "/${env.AWS_S3_BUCKET}" at the end. It was auto-normalized to: ${resolvedS3Endpoint}`
    );
  }

  if (isMockS3) {
    console.log('\n[Result] Storage is currently running in MOCK mode.');
    console.log(
      'To test live Cloudflare R2 uploads, add your R2 API Token credentials (AWS_ACCESS_KEY_ID & AWS_SECRET_ACCESS_KEY) in backend/.env and re-run: npm run test:storage'
    );
    return;
  }

  const testKey = S3Service.generateObjectKey('DIAGNOSTIC', 'Other', 'r2_connection_test.txt');
  const testPayload = `Shree Krishna Gas Agency R2 connectivity check at ${new Date().toISOString()}`;

  try {
    console.log('\n1. Checking bucket access (HeadBucket)...');
    await s3Client.send(new HeadBucketCommand({ Bucket: env.AWS_S3_BUCKET }));
    console.log('   OK: Bucket is reachable and credentials are valid.');

    console.log('2. Generating presigned PUT upload URL...');
    const { uploadUrl } = await S3Service.getPresignedUploadUrl(testKey, 'text/plain');
    console.log('   OK: Presigned PUT URL generated.');

    console.log('3. Uploading test file via presigned PUT URL (simulating mobile/web client)...');
    const putRes = await fetch(uploadUrl, {
      method: 'PUT',
      headers: { 'Content-Type': 'text/plain' },
      body: testPayload,
    });
    if (!putRes.ok) {
      const errText = await putRes.text();
      throw new Error(`Presigned PUT failed with HTTP ${putRes.status}: ${errText}`);
    }
    console.log('   OK: File uploaded successfully to R2.');

    console.log('4. Verifying object exists (HeadObject)...');
    const exists = await S3Service.objectExists(testKey);
    if (!exists) {
      throw new Error('HeadObject returned false right after upload.');
    }
    console.log('   OK: Object verified in bucket.');

    console.log('5. Generating presigned GET view URL and downloading back...');
    const viewUrl = await S3Service.getPresignedViewUrl(testKey, 'r2_connection_test.txt', false);
    const getRes = await fetch(viewUrl);
    if (!getRes.ok) {
      throw new Error(`Presigned GET failed with HTTP ${getRes.status}`);
    }
    const downloadedText = await getRes.text();
    if (downloadedText !== testPayload) {
      throw new Error('Downloaded content did not match uploaded content.');
    }
    console.log('   OK: Downloaded content matches uploaded file.');

    console.log('6. Cleaning up test object (DeleteObject)...');
    const deleted = await S3Service.deleteObject(testKey);
    if (!deleted) {
      console.warn('   Warning: Failed to delete temporary test object:', testKey);
    } else {
      console.log('   OK: Test object deleted.');
    }

    console.log('\n[SUCCESS] Cloudflare R2 integration is 100% working!');
  } catch (error: any) {
    console.error('\n[FAILED] Storage test failed:', error?.message || error);
    if (error?.$metadata?.httpStatusCode === 403) {
      console.error(
        'Hint: 403 Forbidden — check that your R2 API Token has "Object Read & Write" permission for bucket "' +
          env.AWS_S3_BUCKET +
          '".'
      );
    } else if (error?.$metadata?.httpStatusCode === 404) {
      console.error(
        'Hint: 404 Not Found — verify bucket name "' +
          env.AWS_S3_BUCKET +
          '" exists in Cloudflare account.'
      );
    }
    process.exit(1);
  }
}

runStorageDiagnostic();
