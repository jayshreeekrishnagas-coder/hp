import mongoose, { Document, Schema } from 'mongoose';

export interface ICustomerAddress {
  houseNumber?: string;
  streetLocality?: string;
  villageCity: string;
  district: string;
  state: string;
  pinCode: string;
  fullAddress?: string;
}

export interface IGasConnectionDetails {
  connectionNumber: string;
  consumerNumber?: string;
  lpgId?: string;
  consumerStatus?: string; // e.g. "Active", "Blocked by SO", "Blocked by Distributor"
  subNatureCode?: string; // e.g. "16-PMUY", "1618-Ujjwala-2 Non-Migrant"
  consumerType?: string; // e.g. "PMUY"
  deliveryArea?: string;
  linkedDeliveryman?: string;
  connectionType: string; // e.g. "Domestic 14.2kg", "Commercial 19kg", "Ujjwala PMUY", "5kg Domestic"
  connectionStatus: string; // "Active", "Suspended", "Surrendered", "Pending Verification"
  connectionDate?: Date;
  cylinderCount: number;
  regulatorCount: number;
  agencyNotes?: string;
}

export interface IKycDetails {
  isKycCompleted?: boolean;
  ekycStatus?: string; // e.g. "Completed", "Pending"
  ekycDate?: string;
  maskedAadhar?: string;
  eligibleForSubsidy?: string;
  ctcFlag?: string;
  ctcDate?: string;
  pfmsBeneficiaryId?: string;
  pfmsBeneficiaryType?: string;
  bankAccountNo?: string;
  bankIfscCode?: string;
}

export interface ICustomer extends Document {
  customerId: string; // SKG-10001
  fullName: string;
  mobileNumber?: string;
  alternateMobileNumber?: string;
  dateOfBirth?: Date;
  gender?: 'Male' | 'Female' | 'Other';
  photographKey?: string;
  address: ICustomerAddress;
  gasConnectionDetails: IGasConnectionDetails;
  kycDetails?: IKycDetails;
  status: 'Active' | 'Inactive' | 'Pending KYC';
  isDeleted: boolean;
  deletedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const AddressSchema = new Schema<ICustomerAddress>(
  {
    houseNumber: { type: String, trim: true, default: '' },
    streetLocality: { type: String, trim: true, default: '' },
    villageCity: { type: String, required: true, trim: true },
    district: { type: String, required: true, trim: true },
    state: { type: String, required: true, trim: true, default: 'Madhya Pradesh' },
    pinCode: { type: String, required: true, trim: true },
    fullAddress: { type: String, trim: true },
  },
  { _id: false }
);

const GasConnectionSchema = new Schema<IGasConnectionDetails>(
  {
    connectionNumber: { type: String, required: true, trim: true, index: true },
    consumerNumber: { type: String, trim: true, default: '', index: true },
    lpgId: { type: String, trim: true, default: '', index: true },
    consumerStatus: { type: String, trim: true, default: '' },
    subNatureCode: { type: String, trim: true, default: '' },
    consumerType: { type: String, trim: true, default: '' },
    deliveryArea: { type: String, trim: true, default: '', index: true },
    linkedDeliveryman: { type: String, trim: true, default: '' },
    connectionType: { type: String, required: true, trim: true, default: 'Domestic 14.2kg' },
    connectionStatus: {
      type: String,
      required: true,
      enum: ['Active', 'Suspended', 'Surrendered', 'Pending Verification'],
      default: 'Active',
    },
    connectionDate: { type: Date },
    cylinderCount: { type: Number, default: 1, min: 1 },
    regulatorCount: { type: Number, default: 1, min: 1 },
    agencyNotes: { type: String, trim: true },
  },
  { _id: false }
);

const KycDetailsSchema = new Schema<IKycDetails>(
  {
    isKycCompleted: { type: Boolean, default: false },
    ekycStatus: { type: String, trim: true, default: '', index: true },
    ekycDate: { type: String, trim: true, default: '' },
    maskedAadhar: { type: String, trim: true, default: '' },
    eligibleForSubsidy: { type: String, trim: true, default: '' },
    ctcFlag: { type: String, trim: true, default: '' },
    ctcDate: { type: String, trim: true, default: '' },
    pfmsBeneficiaryId: { type: String, trim: true, default: '' },
    pfmsBeneficiaryType: { type: String, trim: true, default: '' },
    bankAccountNo: { type: String, trim: true, default: '' },
    bankIfscCode: { type: String, trim: true, default: '' },
  },
  { _id: false }
);

const CustomerSchema = new Schema<ICustomer>(
  {
    customerId: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      index: true,
    },
    fullName: {
      type: String,
      required: true,
      trim: true,
      index: true,
    },
    mobileNumber: {
      type: String,
      required: false,
      trim: true,
      default: '',
      index: true,
    },
    alternateMobileNumber: {
      type: String,
      trim: true,
      default: '',
    },
    dateOfBirth: {
      type: Date,
    },
    gender: {
      type: String,
      enum: ['Male', 'Female', 'Other'],
    },
    photographKey: {
      type: String,
      trim: true,
    },
    address: {
      type: AddressSchema,
      required: true,
    },
    gasConnectionDetails: {
      type: GasConnectionSchema,
      required: true,
    },
    kycDetails: {
      type: KycDetailsSchema,
      default: () => ({}),
    },
    status: {
      type: String,
      enum: ['Active', 'Inactive', 'Pending KYC'],
      default: 'Active',
      index: true,
    },
    isDeleted: {
      type: Boolean,
      default: false,
      index: true,
    },
    deletedAt: {
      type: Date,
    },
  },
  {
    timestamps: true,
  }
);

// Compound indexes for high performance query & search on ~8,000 customers
CustomerSchema.index({ fullName: 'text', customerId: 'text', mobileNumber: 'text' });
CustomerSchema.index({ isDeleted: 1, createdAt: -1 });
CustomerSchema.index({ isDeleted: 1, status: 1, createdAt: -1 });

export const Customer = mongoose.model<ICustomer>('Customer', CustomerSchema);
