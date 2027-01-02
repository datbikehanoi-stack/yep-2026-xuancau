export type Participant = {
  id: string;
  phone: string;
  full_name: string;
  department: string | null;
  avatar_url: string | null;
  lucky_number: number | null;
  is_checked_in: boolean;
  checked_in?: boolean;
  checked_in_at: string | null;
  checkin_photo_url?: string | null;
  gift_received?: boolean;
  gift_received_at?: string | null;
  has_won?: boolean;
  won_prize?: string | null;
  is_guest?: boolean;
  eligible_for_prize?: boolean;
};
