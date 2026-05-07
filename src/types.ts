export type TransactionType = 'income' | 'expense';
export type BorrowLendType = 'borrow' | 'lend';
export type BorrowLendStatus = 'pending' | 'paid';
export type SavingType = 'deposit' | 'withdraw';

export interface Transaction {
  id?: string;
  userId: string;
  type: TransactionType;
  amount: number;
  category: string;
  date: any; // Firestore Timestamp
  notes?: string;
}

export interface BorrowLend {
  id?: string;
  userId: string;
  personName: string;
  amount: number;
  date: any; // Firestore Timestamp
  type: BorrowLendType;
  status: BorrowLendStatus;
  notes?: string;
}

export interface Saving {
  id?: string;
  userId: string;
  type: SavingType;
  amount: number;
  date: any; // Firestore Timestamp
  notes?: string;
}

export interface UserProfile {
  uid: string;
  email: string;
  displayName?: string;
  photoURL?: string;
  role?: 'user' | 'admin';
}

export interface Category {
  id?: string;
  userId: string;
  name: string;
  type: TransactionType;
}
