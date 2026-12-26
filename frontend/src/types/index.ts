export type UserRole = 'ADMIN' | 'CASHIER';
export type ShiftType = 'DAY' | 'NIGHT';
export type IngredientUnit = 'KG' | 'L' | 'PIECE';
export type ShiftStatus = 'OPEN' | 'CLOSED';

export type AuditAction =
  | 'SHIFT_OPENED'
  | 'SHIFT_CLOSED'
  | 'ITEM_REMOVED_FROM_CART'
  | 'CART_CLEARED'
  | 'COFFEE_PACK_OPENED'
  | 'INGREDIENT_RESTOCK'
  | 'ORDER_VOID_ATTEMPT';

export interface User {
  _id: string;
  name: string;
  role: UserRole;
  shiftType?: ShiftType;
  isActive?: boolean;
}

export interface Ingredient {
  _id: string;
  name: string;
  unit: IngredientUnit;
  currentStock: number;
  alertThresholdPercent: number;
  pricePerUnit: number;
  isActive: boolean;
}

export interface ProductIngredient {
  ingredientId: string | { _id: string; name: string; unit: IngredientUnit };
  quantity: number;
}

export interface Product {
  _id: string;
  name: string;
  price: number;
  category: string;
  coffeeDoses: number;
  trackStock: boolean;
  isAvailable: boolean;
  ingredients: ProductIngredient[];
}

export interface ShiftIngredientAlert {
  name: string;
  difference: number;
  differenceCost: number;
}

export interface Shift {
  _id: string;
  cashierId: string | User;
  shiftType: ShiftType;
  openedAt: string;
  closedAt?: string;
  status: ShiftStatus;
  openingCash: number;
  expectedCash?: number;
  declaredCash?: number;
  cashDifference?: number;
  coffeePacksOpened: number;
  coffeeAlert?: boolean;
  ingredientAlerts?: ShiftIngredientAlert[];
}

export interface ShiftStockSnapshot {
  _id: string;
  shiftId: string;
  ingredientId: string | { _id: string; name: string; unit: IngredientUnit };
  openingCount: number;
  expectedClosing?: number;
  declaredClosing?: number;
  difference?: number;
  differenceCost?: number;
}

export interface OrderItem {
  productId: string;
  name: string;
  quantity: number;
  unitPrice: number;
  coffeeDoses: number;
  ingredientsConsumed: { ingredientId: string; quantity: number }[];
}

export interface Order {
  _id: string;
  shiftId: string;
  cashierId: string;
  items: OrderItem[];
  totalAmount: number;
  createdAt: string;
}

export interface AuditLog {
  _id: string;
  shiftId?: string;
  cashierId: string | User;
  action: AuditAction;
  details: string;
  amountImpact: number;
  createdAt: string;
}

export interface Settings {
  _id: string;
  coffeeYieldPerKg: number;
  alertThresholdPercent: number;
  cashAlertThresholdPercent: number;
}

export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: string;
}

export interface LoginCredentials {
  pinCode?: string;
  password?: string;
  shiftType?: ShiftType;
}

export interface LoginPayload {
  token: string;
  user: User;
  activeShift: Shift | null;
}

export interface AdminDashboardAlert {
  type: 'CASH' | 'COFFEE' | 'INGREDIENT' | 'AUDIT';
  shiftId?: string;
  shiftType?: ShiftType;
  cashier?: string;
  message: string;
  amountImpact: number;
  createdAt: string;
}

export interface AdminShiftSnapshot {
  _id: string;
  ingredientId: string;
  name: string;
  unit: IngredientUnit;
  openingCount: number;
  expectedClosing: number;
  declaredClosing?: number;
  difference?: number;
  differenceCost?: number;
  isAlert: boolean;
}

export interface AdminShiftSummary {
  _id: string;
  status: ShiftStatus;
  shiftType: ShiftType;
  openedAt: string;
  closedAt?: string;
  cashier: { _id?: string; name?: string; role?: UserRole; shiftType?: ShiftType } | null;
  revenue: number;
  ordersCount: number;
  openingCash: number;
  expectedCash: number;
  declaredCash?: number;
  cashDifference?: number;
  cashAlert: boolean;
  coffeeReport: {
    coffeePacksOpened: number;
    coffeeUsedKg: number;
    theoreticalDoses: number;
    soldCoffeeDoses: number;
    coffeeGap: number;
    coffeeAlert: boolean;
  };
  snapshots: AdminShiftSnapshot[];
  ingredientAlerts: ShiftIngredientAlert[];
  auditLogs: AuditLog[];
}

export interface AdminDashboardResponse {
  date: string;
  dayRevenue: number;
  nightRevenue: number;
  totalRevenue: number;
  shifts: AdminShiftSummary[];
  alerts: AdminDashboardAlert[];
}
