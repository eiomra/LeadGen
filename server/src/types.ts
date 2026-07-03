export type Lead = {
  id: string;
  first_name: string | null;
  last_name: string | null;
  email: string | null;
  company: string | null;
  website: string | null;
  phone: string | null;
  source: string;
  status: string;
  segment: string | null;
  score: number;
  raw?: unknown;
  created_at?: string;
};

export type ScrapeResult = {
  website: string;
  email?: string;
  phone?: string;
  contact_page?: string;
  confidence: number;
  status: string;
  raw?: unknown;
};
