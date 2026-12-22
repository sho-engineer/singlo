import { requirePage } from "@/lib/http";
import { TaskView } from "../../task-view";
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  await requirePage();
  return <TaskView id={(await params).id} />;
}
