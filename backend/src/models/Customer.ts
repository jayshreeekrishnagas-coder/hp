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
  connectionType: string; // e.g. "Domestic 14.2kg", "Commercial 19kg", "Ujjwala PMUY", "5kg Domestic"
  connectionStatus: string; // "Active", "Suspended", "Surrendered", "Pending Verification"
  connectionDate?: Date;
  cylinderCount: number;
  regulatorCount: number;
  agencyNotes?: string;
}

export interface ICustomer extends Document {
  customerId: string; // SKG-10001
  fullName: string;
  mobileNumber: string;
  alternateMobileNumber?: string;
  dateOfBirth?: Date;
  gender?: 'Male' | 'Female' | 'Other';
  photographKey?: string;
  address: ICustomerAddress;
  gasConnectionDetails: IGasConnectionDetails;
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
    consumerNumber: { type: String, trim: true, default: '' },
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
      required: true,
      trim: true,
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

export const Customer = mongoose.model<ICustomer>('Customer', CustomerSchema);
