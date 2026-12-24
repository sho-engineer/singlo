// 画面が止まったときの受け皿。真っ黒のままにせず、続きから始められるようにする
import React from "react";
import { tell } from "./watch";
import { amb } from "./amb";
import { art } from "./ui";
const AGAIN = "rpgStopped", times = () => { try { return +sessionStorage[AGAIN] || 0; } catch { return 0; } };
export class Safe extends React.Component {
  state = { broken: false, n: 0 };
  static getDerivedStateFromError() { return { broken: true }; }
  componentDidCatch(e) { tell(e, "stop"); const n = times() + 1; try { sessionStorage[AGAIN] = n; } catch { /* 数えられなくても、案内は出す */ } this.setState({ n }); try { amb.leave(); } catch { /* 音も止まっていたら、そのまま */ } }
  // 何度も止まるときだけ: いまの続きを別の名前でとっておいて、最初から
  fresh() { try { localStorage.rpgBroken = localStorage.rpg || ""; localStorage.removeItem("rpg"); sessionStorage.removeItem(AGAIN); } catch { /* 残せない端末 */ } location.reload(); }
  render() {
    if (!this.state.broken) return this.props.children;
    return <div className="rpg broken" role="alert"><img src={art("lolo")} alt="" /><h1>画面が、止まってしまいました</h1>
      <p>進んだところまでは、残っています。</p><button className="go" onClick={() => location.reload()}>続きからはじめる</button>
      {this.state.n > 1 && <button className="quietbtn" onClick={() => this.fresh()}>何度も止まるときは、最初から</button>}
      <p className="fine">止まった場所だけを、運営に知らせました。</p></div>;
  }
}
