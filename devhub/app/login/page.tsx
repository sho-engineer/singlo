import { env } from "@/lib/config";
import { Login } from "../login-form";
export default function Page() {
  return <Login code={!!env.totp()} ready={!!env.adminUser() && !!env.passwordHash()} />;
}
