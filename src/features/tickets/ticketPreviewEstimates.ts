export interface PreviewEstimates {
  current_fe_estimate?: number | null;
  current_be_estimate?: number | null;
  current_project_estimate?: number | null;
  actual_frontend_hours?: number | null;
  actual_backend_hours?: number | null;
  actual_project_hours?: number | null;
}

export function ticketPreviewEstimates(data: PreviewEstimates) {
  return [
    { discipline: "FE", estimate: Number(data.current_fe_estimate ?? 0), logged: Number(data.actual_frontend_hours ?? 0) },
    { discipline: "BE", estimate: Number(data.current_be_estimate ?? 0), logged: Number(data.actual_backend_hours ?? 0) },
    { discipline: "Project", estimate: Number(data.current_project_estimate ?? 0), logged: Number(data.actual_project_hours ?? 0) },
  ].filter((row) => row.estimate > 0 || row.logged > 0);
}