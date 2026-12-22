import { api } from "@/lib/http";
import { overview } from "@/lib/tasks";
export const GET = api(() => overview());
