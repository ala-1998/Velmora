import mongoose, { type Document, Schema, type Types } from 'mongoose';

export type AuditAction =
  | 'SHIFT_OPENED'
  | 'SHIFT_CLOSED'
  | 'ITEM_REMOVED_FROM_CART'
  | 'CART_CLEARED'
  | 'COFFEE_PACK_OPENED'
  | 'INGREDIENT_RESTOCK'
  | 'ORDER_VOID_ATTEMPT';

export interface IAuditLog extends Document {
  shiftId?: Types.ObjectId;
  cashierId: Types.ObjectId;
  action: AuditAction;
  details: string;
  amountImpact: number;
  createdAt: Date;
}

const AuditLogSchema = new Schema<IAuditLog>(
  {
    shiftId: {
      type: Schema.Types.ObjectId,
      ref: 'Shift',
      required: false,
      index: true,
    },
    cashierId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    action: {
      type: String,
      enum: [
        'SHIFT_OPENED',
        'SHIFT_CLOSED',
        'ITEM_REMOVED_FROM_CART',
        'CART_CLEARED',
        'COFFEE_PACK_OPENED',
        'INGREDIENT_RESTOCK',
        'ORDER_VOID_ATTEMPT',
      ],
      required: true,
      index: true,
    },
    details: {
      type: String,
      required: true,
      trim: true,
    },
    amountImpact: {
      type: Number,
      required: true,
      default: 0,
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

export const AuditLog = mongoose.model<IAuditLog>('AuditLog', AuditLogSchema);
