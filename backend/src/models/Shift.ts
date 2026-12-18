import mongoose, { type Document, Schema, type Types } from 'mongoose';
import type { ShiftType } from './User';

export type ShiftStatus = 'OPEN' | 'CLOSED';

export interface IShiftIngredientAlert {
  name: string;
  difference: number;
  differenceCost: number;
}

export interface IShift extends Document {
  cashierId: Types.ObjectId;
  shiftType: ShiftType;
  openedAt: Date;
  closedAt?: Date;
  status: ShiftStatus;
  openingCash: number;
  expectedCash: number;
  declaredCash?: number;
  cashDifference?: number;
  coffeePacksOpened: number;
  coffeeAlert?: boolean;
  ingredientAlerts?: IShiftIngredientAlert[];
  createdAt: Date;
  updatedAt: Date;
}

const ShiftIngredientAlertSchema = new Schema<IShiftIngredientAlert>(
  {
    name: { type: String, required: true },
    difference: { type: Number, required: true },
    differenceCost: { type: Number, required: true },
  },
  { _id: false }
);

const ShiftSchema = new Schema<IShift>(
  {
    cashierId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    shiftType: {
      type: String,
      enum: ['DAY', 'NIGHT'],
      required: true,
    },
    openedAt: {
      type: Date,
      required: true,
      default: Date.now,
    },
    closedAt: {
      type: Date,
    },
    status: {
      type: String,
      enum: ['OPEN', 'CLOSED'],
      required: true,
      default: 'OPEN',
      index: true,
    },
    openingCash: {
      type: Number,
      required: true,
      default: 0,
      min: 0,
    },
    expectedCash: {
      type: Number,
      required: true,
      default: 0,
      min: 0,
    },
    declaredCash: {
      type: Number,
      min: 0,
    },
    cashDifference: {
      type: Number,
    },
    coffeePacksOpened: {
      type: Number,
      required: true,
      default: 0,
      min: 0,
    },
    coffeeAlert: {
      type: Boolean,
      default: false,
    },
    ingredientAlerts: {
      type: [ShiftIngredientAlertSchema],
      default: [],
    },
  },
  { timestamps: true }
);

export const Shift = mongoose.model<IShift>('Shift', ShiftSchema);
