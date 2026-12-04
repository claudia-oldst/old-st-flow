export type ActivityKind =
  | "status_changed"
  | "label_added"
  | "label_removed"
  | "feedback_converted"
  | "child_logged";

export interface StatusSnapshot {
  id?: string;
  name: string;
  color?: string;
}

export interface ActivityDetails {
  // status_changed
  overall?: { from: StatusSnapshot | null; to: StatusSnapshot | null; automatic?: boolean };
  fe?: { from: string; to: string };
  be?: { from: string; to: string };
  // label_added / label_removed
  label_id?: string;
  name?: string;
  color?: string;
  // feedback_converted
  from_id?: string;
  to_id?: string;
  to_type?: string;
  // child_logged
  ticket_id?: string;
  formatted_id?: string;
  title?: string;
  type?: string;
}

export interface ActivityRow {
  id: string;
  ticket_id: string;
  actor_id: string | null;
  kind: ActivityKind;
  details: ActivityDetails;
  created_at: string;
  actor: { id: string; name: string; avatar_color?: string } | null;
}
