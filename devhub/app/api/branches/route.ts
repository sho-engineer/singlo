import { api } from "@/lib/http";
import { branches } from "@/lib/github";
export const GET = api(async (req) => ({ branches: await branches(new URL(req.url).searchParams.get("repo") || "") }));
