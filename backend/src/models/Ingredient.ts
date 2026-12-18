import mongoose, { type Document, Schema } from 'mongoose';

export type IngredientUnit = 'KG' | 'L' | 'PIECE';

export interface IIngredient extends Document {
  name: string;
  unit: IngredientUnit;
  currentStock: number;
  alertThresholdPercent: number;
  pricePerUnit: number;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const IngredientSchema = new Schema<IIngredient>(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      unique: true,
    },
    unit: {
      type: String,
      enum: ['KG', 'L', 'PIECE'],
      required: true,
    },
    currentStock: {
      type: Number,
      required: true,
      default: 0,
      min: 0,
    },
    alertThresholdPercent: {
      type: Number,
      required: true,
      default: 10,
      min: 0,
    },
    pricePerUnit: {
      type: Number,
      required: true,
      default: 0,
      min: 0,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  { timestamps: true }
);

export const Ingredient = mongoose.model<IIngredient>('Ingredient', IngredientSchema);
