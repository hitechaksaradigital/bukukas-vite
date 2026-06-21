export interface Account {
  id: number;
  name: string;
  balance: number;
}

export interface Category {
  id: number;
  name: string;
  icon: string;
  type: "income" | "expense";
}

export interface Transaction {
  id: number;
  date: string;
  description: string;
  amount: number;
  type: "income" | "expense" | "transfer";
  categoryName: string | null;
  categoryIcon: string | null;
  accountName: string | null;
  fromAccountName: string | null;
  toAccountName: string | null;
  isRecurring: number;
  hasAttachment: number;
}
