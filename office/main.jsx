// 運営の部屋（/office/）。ゲームやサイトとは別のページ
import React from "react";
import { createRoot } from "react-dom/client";
import { Office } from "../rpg/Office";
createRoot(document.getElementById("root")).render(<Office start={/^#(stats|feedback)$/.test(location.hash) ? location.hash.slice(1) : "stats"} />);
import("../rpg/breaks").then((m) => m.start()).catch(() => {}); // 言葉の途中で折れないように
