import mongoose, { type Document, Schema } from 'mongoose';

export type UserRole = 'ADMIN' | 'CASHIER';
export type ShiftType = 'DAY' | 'NIGHT';

export interface IUser extends Document {
  name: string;
  role: UserRole;
  shiftType?: ShiftType;
  pinCode: string;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const UserSchema = new Schema<IUser>(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },
    role: {
      type: String,
      enum: ['ADMIN', 'CASHIER'],
      required: true,
    },
    shiftType: {
      type: String,
      enum: ['DAY', 'NIGHT'],
      required: false,
    },
    pinCode: {
      type: String,
      required: true,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  { timestamps: true }
);

export const User = mongoose.model<IUser>('User', UserSchema);
