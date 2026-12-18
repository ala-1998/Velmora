import mongoose, { type Document, Schema, type Types } from 'mongoose';

export interface IOrderIngredientConsumed {
  ingredientId: Types.ObjectId;
  quantity: number;
}

export interface IOrderItem {
  productId: Types.ObjectId;
  name: string;
  quantity: number;
  unitPrice: number;
  coffeeDoses: number;
  ingredientsConsumed: IOrderIngredientConsumed[];
}

export interface IOrder extends Document {
  shiftId: Types.ObjectId;
  cashierId: Types.ObjectId;
  items: IOrderItem[];
  totalAmount: number;
  createdAt: Date;
}

const OrderIngredientConsumedSchema = new Schema<IOrderIngredientConsumed>(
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

const OrderItemSchema = new Schema<IOrderItem>(
  {
    productId: {
      type: Schema.Types.ObjectId,
      ref: 'Product',
      required: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
    },
    quantity: {
      type: Number,
      required: true,
      min: 1,
    },
    unitPrice: {
      type: Number,
      required: true,
      min: 0,
    },
    coffeeDoses: {
      type: Number,
      required: true,
      default: 0,
      min: 0,
    },
    ingredientsConsumed: {
      type: [OrderIngredientConsumedSchema],
      default: [],
    },
  },
  { _id: false }
);

const OrderSchema = new Schema<IOrder>(
  {
    shiftId: {
      type: Schema.Types.ObjectId,
      ref: 'Shift',
      required: true,
      index: true,
    },
    cashierId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    items: {
      type: [OrderItemSchema],
      required: true,
      validate: {
        validator: (val: IOrderItem[]) => Array.isArray(val) && val.length > 0,
        message: 'Une commande doit contenir au moins un article.',
      },
    },
    totalAmount: {
      type: Number,
      required: true,
      min: 0,
    },
    createdAt: {
      type: Date,
      required: true,
      default: Date.now,
      index: true,
    },
  },
  { timestamps: false }
);

export const Order = mongoose.model<IOrder>('Order', OrderSchema);
