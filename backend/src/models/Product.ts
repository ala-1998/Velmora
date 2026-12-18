import mongoose, { type Document, Schema, type Types } from 'mongoose';

export interface IProductIngredient {
  ingredientId: Types.ObjectId;
  quantity: number;
}

export interface IProduct extends Document {
  name: string;
  price: number;
  category: string;
  coffeeDoses: number;
  trackStock: boolean;
  isAvailable: boolean;
  ingredients: IProductIngredient[];
  createdAt: Date;
  updatedAt: Date;
}

const ProductIngredientSchema = new Schema<IProductIngredient>(
  {
    ingredientId: {
      type: Schema.Types.ObjectId,
      ref: 'Ingredient',
      required: true,
    },
    quantity: {
      type: Number,
      required: true,
      min: 0,
    },
  },
  { _id: false }
);

const ProductSchema = new Schema<IProduct>(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      unique: true,
    },
    price: {
      type: Number,
      required: true,
      min: 0,
    },
    category: {
      type: String,
      required: true,
      trim: true,
    },
    coffeeDoses: {
      type: Number,
      required: true,
      default: 0,
      min: 0,
    },
    trackStock: {
      type: Boolean,
      required: true,
      default: true,
    },
    isAvailable: {
      type: Boolean,
      required: true,
      default: true,
    },
    ingredients: {
      type: [ProductIngredientSchema],
      default: [],
    },
  },
  { timestamps: true }
);

export const Product = mongoose.model<IProduct>('Product', ProductSchema);
