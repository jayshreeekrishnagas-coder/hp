import mongoose, { Document, Schema } from 'mongoose';

export interface ICounter extends Document {
  counterName: string;
  sequenceValue: number;
}

const CounterSchema = new Schema<ICounter>(
  {
    counterName: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    sequenceValue: {
      type: Number,
      default: 10000,
    },
  },
  {
    timestamps: true,
  }
);

export const Counter = mongoose.model<ICounter>('Counter', CounterSchema);
