import mongoose, { type Document, Schema, type Types } from 'mongoose';

export interface IShiftStockSnapshot extends Document {
  shiftId: Types.ObjectId;
  ingredientId: Types.ObjectId;
  openingCount: number;
  expectedClosing: number;
  declaredClosing?: number;
  difference?: number;
  differenceCost?: number;
  createdAt: Date;
  updatedAt: Date;
}

const ShiftStockSnapshotSchema = new Schema<IShiftStockSnapshot>(
  {
    shiftId: {
      type: Schema.Types.ObjectId,
      ref: 'Shift',
      required: true,
      index: true,
    },
    ingredientId: {
      type: Schema.Types.ObjectId,
      ref: 'Ingredient',
      required: true,
      index: true,
    },
    openingCount: {
      type: Number,
      required: true,
      default: 0,
      min: 0,
    },
    expectedClosing: {
      type: Number,
      required: true,
      default: 0,
    },
    declaredClosing: {
      type: Number,
      min: 0,
    },
    difference: {
      type: Number,
    },
    differenceCost: {
      type: Number,
    },
  },
  { timestamps: true }
);

ShiftStockSnapshotSchema.index({ shiftId: 1, ingredientId: 1 }, { unique: true });

export const ShiftStockSnapshot = mongoose.model<IShiftStockSnapshot>(
  'ShiftStockSnapshot',
  ShiftStockSnapshotSchema
);
