export type UserRole = "user" | "admin";

export interface User {
  id: number;
  email: string;
  displayName: string;
  passwordHash: string;
  role: UserRole;
  createdAt: string;
}

export type LotStatus = "pending" | "active" | "closed";

export interface Lot {
  id: number;
  title: string;
  description: string;
  startingPrice: number;
  currentPrice: number;
  durationSeconds: number;
  status: LotStatus;
  createdByUserId: User["id"];
  createdAt: string;
  startedAt: string | null;
  endsAt: string | null;
  highestBidderUserId: User["id"] | null;
  winnerUserId: User["id"] | null;
}

export interface Bid {
  id: number;
  lotId: Lot["id"];
  userId: User["id"];
  amount: number;
  createdAt: string;
}

export interface Message {
  id: number;
  lotId: Lot["id"];
  authorUserId: User["id"];
  text: string;
  createdAt: string;
}

export interface LegacyMessage {
  id: number;
  author: string;
  authorUserId?: User["id"];
  text: string;
  createdAt: string;
}

export interface NewsItem {
  id: number;
  title: string;
  content: string;
  authorUserId: User["id"];
  lotId: Lot["id"] | null;
  createdAt: string;
}

export interface Data {
  users: User[];
  lots: Lot[];
  bids: Bid[];
  messages: (Message | LegacyMessage)[];
  news: NewsItem[];
}
