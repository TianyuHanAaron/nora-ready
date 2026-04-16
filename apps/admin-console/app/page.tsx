import { AdminConsoleSurface } from "../components/admin-console";
import { loadAdminConsoleModel } from "../lib/admin-data";

export default async function Page() {
  const model = await loadAdminConsoleModel();

  return <AdminConsoleSurface model={model} />;
}
