import { NurseDashboardSurface } from "../components/nurse-dashboard-demo";
import { loadDashboardSurfaceData } from "../lib/dashboard-data";

export default async function Page() {
  const surface = await loadDashboardSurfaceData();

  return <NurseDashboardSurface surface={surface} />;
}
