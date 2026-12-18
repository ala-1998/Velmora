import mongoose, { type Document, Schema } from 'mongoose';

export interface ISettings extends Document {
  coffeeYieldPerKg: number;
  alertThresholdPercent: number;
  cashAlertThresholdPercent: number;
  createdAt: Date;
  updatedAt: Date;
}

const SettingsSchema = new Schema<ISettings>(
  {
    coffeeYieldPerKg: {
      type: Number,
      required: true,
      default: 115,
      min: 1,
    },
    alertThresholdPercent: {
      type: Number,
      required: true,
      default: 10,
      min: 0,
    },
    cashAlertThresholdPercent: {
      type: Number,
      required: true,
      default: 2,
      min: 0,
    },
  },
  { timestamps: true }
);

export const Settings = mongoose.model<ISettings>('Settings', SettingsSchema);
