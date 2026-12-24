// マイクを使えないときの知らせ。外のブラウザへ出る道と、声を出さずに進む道をつける
import React from "react";
import { ChevronRight, ExternalLink } from "lucide-react";
import { outside } from "./mic";
export const Outside = () => { const href = outside(location.href); return href && <a className="outside" href={href}><ExternalLink size={18} aria-hidden="true" />ブラウザで開く</a>; };
export function Oops({ text, onSkip }) {
  return <div className="error oops" role="alert"><p>{text}</p>{/の中では、マイク/.test(text) && <Outside />}{onSkip && <button className="quietbtn" onClick={onSkip}>声を出さずに進む<ChevronRight size={18} /></button>}</div>;
}
