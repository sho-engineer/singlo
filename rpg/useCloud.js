import { useEffect, useState } from "react";
import { cloud } from "./cloud";
export function useCloud() { const [, f] = useState(0); useEffect(() => cloud.on(() => f((n) => n + 1)), []); return cloud; }
