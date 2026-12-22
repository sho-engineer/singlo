import { requirePage } from "@/lib/http";
import { Home } from "./home";
export default async function Page() {
  await requirePage();
  return <Home />;
}
