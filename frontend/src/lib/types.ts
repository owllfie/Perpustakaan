export type AuthorRef = { author: { id: number; name: string } };
export type CategoryRef = { category: { id: number; name: string; slug: string } };

export type Book = {
  id: number;
  title: string;
  isbn?: string | null;
  subtitle?: string | null;
  publisher?: string | null;
  publicationYear?: number | null;
  edition?: string | null;
  language?: string | null;
  pageCount?: number | null;
  description?: string | null;
  coverImageUrl?: string | null;
  deletedAt?: string | null;
  createdAt?: string;
  authors?: AuthorRef[];
  categories?: CategoryRef[];
  availableCopies?: number;
  totalCopies?: number;
  copies?: { id: number; barcode: string; status: string; condition: string; quantity?: number; shelfLocation?: string | null }[];
};

export type BookCopy = {
  id: number;
  bookId: number;
  barcode: string;
  status: string;
  condition: string;
  quantity: number;
  activeLoans?: number;
  availableQty?: number;
  shelfLocation?: string | null;
  acquisitionDate?: string | null;
  acquisitionPrice?: number | null;
  notes?: string | null;
};

export type Author = { id: number; name: string; biography?: string | null };
export type Category = { id: number; name: string; slug: string; description?: string | null };

export type Member = {
  id: number;
  memberNumber: string;
  phone?: string | null;
  address?: string | null;
  status: string;
  joinedAt: string;
  membershipExpiresAt?: string | null;
  user: { id: number; name: string; email: string; isActive: boolean; createdAt?: string };
  _count?: { loans: number; reservations: number; fines: number };
};

export type Fine = {
  id: number;
  reason: string;
  amount: number;
  status: string;
  createdAt: string;
  paidAt?: string | null;
  paymentMethod?: string | null;
  notes?: string | null;
  member?: { memberNumber: string; user: { name: string } };
  loanItem?: { dueAt: string; returnedAt?: string | null; copy?: { barcode: string; book: { title: string } } };
};

export type Reservation = {
  id: number;
  reservationCode: string;
  status: string;
  queueNumber: number;
  reservedAt: string;
  readyAt?: string | null;
  expiresAt?: string | null;
  completedAt?: string | null;
  book?: { id: number; title: string; isbn?: string | null };
  member?: { memberNumber: string; user: { name: string } };
};

export type LoanItem = {
  id: number;
  status: string;
  dueAt: string;
  returnedAt?: string | null;
  renewalCount: number;
  conditionAtBorrow?: string | null;
  conditionAtReturn?: string | null;
  copy: { id: number; barcode: string; book: { id?: number; title: string; isbn?: string | null } };
  fines?: Fine[];
};

export type Loan = {
  id: number;
  transactionCode: string;
  status: string;
  borrowedAt: string;
  notes?: string | null;
  member: { id: number; memberNumber: string; user: { name: string; email?: string } };
  items: LoanItem[];
};

export type Notification = {
  id: number;
  title: string;
  message: string;
  type: string;
  readAt?: string | null;
  createdAt: string;
};

export type LibrarySettings = {
  id: number;
  loanDurationDays: number;
  maxActiveLoans: number;
  finePerDay: number;
  maxRenewals: number;
  reservationHoldDays: number;
  maxActiveReservations: number;
  libraryName: string;
  libraryAddress?: string | null;
  libraryPhone?: string | null;
  libraryEmail?: string | null;
};

export type DashboardSummary = {
  books: number;
  availableCopies: number;
  activeMembers: number;
  activeLoanItems: number;
  unpaidFineCount: number;
  unpaidFineAmount: number;
};

export type MemberSummary = {
  member: Member;
  activeLoans: Loan[];
  overdueItems: number;
  nearestDueAt: string | null;
  activeReservations: Reservation[];
  unpaidFineCount: number;
  unpaidFineAmount: number;
  notifications: Notification[];
};

export type PublicOverview = {
  library: { name: string; address?: string | null; phone?: string | null; email?: string | null } | null;
  stats: { titles: number; totalCopies: number; availableCopies: number; activeMembers: number };
  latestBooks: Book[];
  popularCategories: { id: number; name: string; slug: string; bookCount: number }[];
};

export type AuditLog = {
  id: number;
  action: string;
  entityType: string;
  entityId?: number | null;
  description: string;
  ipAddress?: string | null;
  createdAt: string;
  user?: { name: string; email: string } | null;
};

export type StaffUser = {
  id: number;
  name: string;
  email: string;
  role: string;
  isActive: boolean;
  lastLoginAt?: string | null;
  createdAt?: string;
};
