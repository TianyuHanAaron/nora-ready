import { BedsideExperience } from "../components/bedside-experience";
import { BedsideDemo } from "../components/bedside-demo";
import { loadBedsidePageModel } from "../lib/bedside-data";

export default async function Page() {
  const model = await loadBedsidePageModel();

  if (model.mode === "live") {
    return <BedsideExperience model={model} />;
  }

  return (
    <BedsideDemo
      packId={model.pack.packId}
      version={model.pack.version}
      lastUpdated={model.pack.lastUpdated}
      scenarios={model.pack.scenarios}
      fallbackReason={model.sourceDetail}
    />
  );
}
