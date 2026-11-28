import { getAuth } from "../config/firebase";

export interface RatingData {
  rating: number;
  message?: string;
  userId: string;
  timestamp: number;
}

export interface ProductWithRating {
  id: string;
  name: string;
  description?: string;
  imageUrl?: string;
  images?: string[];
  video?: string;
  category?: string;
  createdAt?: string;
  ratingSum?: number;
  ratingCount?: number;
  averageRating?: number;
  ratings?: { [userId: string]: RatingData };
}

export function getProductUserId(): string {
  try {
    const auth = getAuth();
    if (auth.currentUser) return auth.currentUser.uid;
  } catch {
    // Fallback to local anonymous ID when auth is unavailable
  }
  let anonId = localStorage.getItem("anonUserId");
  if (!anonId) {
    anonId = "anon-" + Math.random().toString(36).slice(2, 10);
    localStorage.setItem("anonUserId", anonId);
  }
  return anonId;
}
