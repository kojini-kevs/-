import { useState, useEffect } from "react";

// ── 定数 ──────────────────────────────────────────────────────────
const VENUES = ["札幌","函館","福島","新潟","東京","中山","中京","京都","阪神","小倉"];
const TICKET_TYPES = ["単勝","複勝","枠連","馬連","馬単","ワイド","3連複","3連単"];
// 券種ごとに選択できる馬の頭数
const TICKET_HORSE_COUNT = {
  "単勝":1, "複勝":1, "枠連":2, "馬連":2, "馬単":2, "ワイド":2, "3連複":3, "3連単":3,
};
const MONTHS = ["1月","2月","3月","4月","5月","6月","7月","8月","9月","10月","11月","12月"];

const fmt   = (n) => (Number(n) || 0).toLocaleString("ja-JP");
const today = () => new Date().toISOString().slice(0, 10);
const uid   = () => Math.random().toString(36).slice(2, 10);

// ── Cloud Storage ─────────────────────────────────────────────────
const STORAGE_KEY = "keiba_data_v2";
async function loadFromCloud() {
  try { const r = await window.storage.get(STORAGE_KEY, true); return r ? JSON.parse(r.value) : null; }
  catch { return null; }
}
async function saveToCloud(data) {
  await window.storage.set(STORAGE_KEY, JSON.stringify(data), true);
}

// ── 初期値 ────────────────────────────────────────────────────────
const emptyHorse  = (num) => ({ id: uid(), num, name: "" });
const emptyRace   = () => ({ id: uid(), name: "", venue: "東京", date: today(), horses: [emptyHorse(1)], tickets: [] });
const emptyTicket = () => ({ id: uid(), type: "単勝", selectedHorses: [], amount: "", return: "" });

// ── CSS ───────────────────────────────────────────────────────────
if (typeof document !== "undefined") {
  const s = document.createElement("style");
  s.textContent = `
    @import url('https://fonts.googleapis.com/css2?family=Noto+Serif+JP:wght@700;800&family=Noto+Sans+JP:wght@400;500;600;700&display=swap');
    @keyframes spin    { to { transform: rotate(360deg); } }
    @keyframes fadeUp  { from { opacity:0; transform:translateY(10px); } to { opacity:1; transform:translateY(0); } }
    @keyframes popIn   { from { opacity:0; transform:scale(0.92); } to { opacity:1; transform:scale(1); } }
    * { -webkit-tap-highlight-color: transparent; box-sizing: border-box; }
    body { margin:0; background:#f0f4ff; }
    input, select, textarea { outline:none; font-family:inherit; }
    input:focus, select:focus, textarea:focus {
      border-color:#4f7fff !important;
      box-shadow:0 0 0 3px rgba(79,127,255,0.15) !important;
    }
    button:active { opacity:0.82; transform:scale(0.97); }
    ::-webkit-scrollbar { width:4px; }
    ::-webkit-scrollbar-thumb { background:#c8d4f8; border-radius:4px; }
  `;
  document.head.appendChild(s);
}

// ════════════════════════════════════════════════════════════════════
// App
// ════════════════════════════════════════════════════════════════════
export default function App() {
  const [races,    setRaces]    = useState([]);
  const [tab,      setTab]      = useState("list");
  const [editRace, setEditRace] = useState(null);
  const [syncing,  setSyncing]  = useState(false);
  const [syncMsg,  setSyncMsg]  = useState("");
  const [loading,  setLoading]  = useState(true);

  useEffect(() => {
    (async () => {
      const cloud = await loadFromCloud();
      if (cloud?.races) setRaces(cloud.races);
      setLoading(false);
    })();
  }, []);

  const upload = async () => {
    setSyncing(true); setSyncMsg("");
    try { await saveToCloud({ races }); setSyncMsg("✓ 完了"); }
    catch { setSyncMsg("⚠ 失敗"); }
    setSyncing(false);
    setTimeout(() => setSyncMsg(""), 3000);
  };

  const goAdd = (race = null) => { setEditRace(race); setTab("add"); };
  const addRace    = (r) => { setRaces(p => [r, ...p]); setTab("list"); };
  const updateRace = (r) => { setRaces(p => p.map(x => x.id === r.id ? r : x)); setEditRace(null); setTab("list"); };
  const deleteRace = (id) => setRaces(p => p.filter(r => r.id !== id));

  if (loading) return <Loader />;

  return (
    <div style={S.app}>
      <header style={S.header}>
        <div style={{ display:"flex", alignItems:"center", gap:10 }}>
          <div style={S.logoBox}>🏇</div>
          <div>
            <div style={S.headerTitle}>競馬収支帳</div>
            <div style={S.headerSub}>{races.length}レース登録済み</div>
          </div>
        </div>
        <div style={{ display:"flex", alignItems:"center", gap:8 }}>
          {syncMsg && <span style={S.syncMsg}>{syncMsg}</span>}
          <button onClick={upload} disabled={syncing} style={S.upBtn}>{syncing ? "⏳" : "☁ 同期"}</button>
        </div>
      </header>

      <main style={S.main}>
        {tab === "list"  && <RaceList  races={races} onEdit={goAdd} onDelete={deleteRace} />}
        {tab === "add"   && <RaceForm  init={editRace} onSave={editRace ? updateRace : addRace} onCancel={() => { setEditRace(null); setTab("list"); }} />}
        {tab === "stats" && <Stats     races={races} />}
      </main>

      <nav style={S.nav}>
        {[["list","📋","一覧"],["add","➕","登録"],["stats","📊","収支"]].map(([k,ic,lb]) => (
          <button key={k} onClick={() => { setEditRace(null); setTab(k); }}
            style={{ ...S.navBtn, ...(tab===k ? S.navActive : {}) }}>
            <div style={{ ...S.navIcon, ...(tab===k ? S.navIconActive : {}) }}>{ic}</div>
            <span>{lb}</span>
          </button>
        ))}
      </nav>
    </div>
  );
}

// ── ローディング ───────────────────────────────────────────────────
function Loader() {
  return (
    <div style={{ background:"#f0f4ff", minHeight:"100dvh", display:"flex", alignItems:"center", justifyContent:"center", flexDirection:"column", gap:16 }}>
      <div style={S.spinner} />
      <p style={{ color:"#4f7fff", fontSize:14, margin:0 }}>読み込み中…</p>
    </div>
  );
}

// ════════════════════════════════════════════════════════════════════
// レース一覧
// ════════════════════════════════════════════════════════════════════
function RaceList({ races, onEdit, onDelete }) {
  if (!races.length) return (
    <div style={{ textAlign:"center", marginTop:80, animation:"fadeUp .4s ease" }}>
      <div style={{ fontSize:64 }}>🏇</div>
      <p style={{ fontFamily:"'Noto Serif JP',serif", fontSize:16, marginTop:12, color:"#64748b" }}>レースを登録しましょう</p>
      <p style={{ fontSize:13, color:"#94a3b8" }}>下の「登録」ボタンから追加できます</p>
    </div>
  );
  return (
    <div style={{ padding:"14px 14px 0", animation:"fadeUp .3s ease" }}>
      {races.map(r => <RaceCard key={r.id} race={r} onEdit={onEdit} onDelete={onDelete} />)}
    </div>
  );
}

function RaceCard({ race, onEdit, onDelete }) {
  const [open, setOpen] = useState(false);
  const bet  = race.tickets.reduce((s,t) => s + (Number(t.amount)||0), 0);
  const ret  = race.tickets.reduce((s,t) => s + (Number(t.return)||0), 0);
  const diff = ret - bet;
  const plus = diff >= 0;
  // horsesが配列か旧形式の文字列かを吸収
  const horseList = Array.isArray(race.horses)
    ? race.horses.filter(h => h.name)
    : (race.horses ? [{ num:1, name: race.horses }] : []);

  return (
    <div style={S.card}>
      <div style={S.cardHead} onClick={() => setOpen(o => !o)}>
        <div style={S.cardLeft}>
          <div style={S.venueChip}>{race.venue}</div>
          <div style={S.cardName}>{race.name || "（レース名未設定）"}</div>
          <div style={S.cardMeta}>📅 {race.date}　🐎 {horseList.length}頭</div>
        </div>
        <div style={{ textAlign:"right", flexShrink:0 }}>
          <div style={{ ...S.diffBadge, background: plus ? "#dcfce7" : "#fee2e2", color: plus ? "#16a34a" : "#dc2626" }}>
            {plus ? "▲+" : "▼"}{fmt(diff)}円
          </div>
          <div style={{ fontSize:11, color:"#94a3b8", marginTop:4 }}>購入 {fmt(bet)}円</div>
        </div>
        <div style={{ marginLeft:8, color:"#94a3b8", fontSize:13, transform: open ? "rotate(180deg)" : "none", transition:"transform .2s" }}>▼</div>
      </div>

      {open && (
        <div style={S.cardBody}>
          {/* 出走馬リスト */}
          {horseList.length > 0 && (
            <div style={{ marginBottom:12 }}>
              <div style={S.subLabel}>出走馬</div>
              <div style={{ display:"flex", flexWrap:"wrap", gap:6 }}>
                {horseList.map(h => (
                  <div key={h.id ?? h.num} style={S.horseTag}>
                    <span style={S.horseTagNum}>{h.num}</span>
                    <span style={S.horseTagName}>{h.name}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 馬券テーブル */}
          {race.tickets.length > 0 ? (
            <>
              <div style={S.subLabel}>馬券</div>
              <div style={{ overflowX:"auto" }}>
                <table style={S.table}>
                  <thead>
                    <tr style={{ background:"#f8faff" }}>
                      {["券種","選択馬","購入","払戻"].map(h => <th key={h} style={S.th}>{h}</th>)}
                    </tr>
                  </thead>
                  <tbody>
                    {race.tickets.map((t, i) => {
                      const label = Array.isArray(t.selectedHorses)
                        ? t.selectedHorses.map(h => `${h.num}.${h.name}`).join(" → ")
                        : (t.horses || "-");
                      return (
                        <tr key={t.id} style={{ background: i%2===0?"#fff":"#fafbff" }}>
                          <td style={S.td}><span style={S.typeChip}>{t.type}</span></td>
                          <td style={{ ...S.td, fontSize:12 }}>{label || "-"}</td>
                          <td style={S.td}>{fmt(t.amount)}円</td>
                          <td style={{ ...S.td, color: Number(t.return)>0?"#4f7fff":"#cbd5e1", fontWeight: Number(t.return)>0?700:400 }}>
                            {t.return ? fmt(t.return)+"円" : "-"}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                  <tfoot>
                    <tr style={{ background:"#f0f4ff" }}>
                      <td colSpan={2} style={{ ...S.td, color:"#94a3b8", fontSize:11 }}>合計</td>
                      <td style={{ ...S.td, fontWeight:700, color:"#1e293b" }}>{fmt(bet)}円</td>
                      <td style={{ ...S.td, fontWeight:700, color:"#4f7fff" }}>{fmt(ret)}円</td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </>
          ) : (
            <p style={{ color:"#cbd5e1", fontSize:13, margin:"8px 0 12px" }}>馬券未登録</p>
          )}

          <div style={{ display:"flex", gap:8, marginTop:10 }}>
            <button onClick={() => onEdit(race)} style={S.editBtn}>✏ 編集</button>
            <button onClick={() => { if(confirm("削除しますか？")) onDelete(race.id); }} style={S.delBtn}>🗑 削除</button>
          </div>
        </div>
      )}
    </div>
  );
}

// ════════════════════════════════════════════════════════════════════
// レース登録フォーム（ステップ式）
// ════════════════════════════════════════════════════════════════════
function RaceForm({ init, onSave, onCancel }) {
  const [step, setStep]       = useState(0); // 0=基本情報, 1=出走馬, 2=馬券
  const [race, setRace]       = useState(() => init ? { ...init } : emptyRace());
  const [horses, setHorses]   = useState(() =>
    init
      ? (Array.isArray(init.horses) ? [...init.horses] : [emptyHorse(1)])
      : [emptyHorse(1)]
  );
  const [tickets, setTickets] = useState(() => init ? [...init.tickets] : []);

  const setR = (k, v) => setRace(r => ({ ...r, [k]: v }));

  // 出走馬操作
  const addHorse = () => setHorses(h => [...h, emptyHorse(h.length + 1)]);
  const updateHorseName = (id, name) => setHorses(h => h.map(x => x.id === id ? { ...x, name } : x));
  const removeHorse = (id) => {
    setHorses(h => {
      const next = h.filter(x => x.id !== id).map((x, i) => ({ ...x, num: i+1 }));
      return next;
    });
    // 削除された馬を馬券から除外
    setTickets(ts => ts.map(t => ({
      ...t,
      selectedHorses: (t.selectedHorses || []).filter(sh => sh.id !== id),
    })));
  };

  // ステップ移動
  const goStep1 = () => {
    if (!race.name.trim()) { alert("レース名を入力してください"); return; }
    setStep(1);
  };
  const goStep2 = () => {
    const filled = horses.filter(h => h.name.trim());
    if (filled.length === 0) { alert("出走馬を1頭以上入力してください"); return; }
    setStep(2);
  };

  const save = () => {
    const validHorses = horses.filter(h => h.name.trim());
    onSave({ ...race, horses: validHorses, tickets });
  };

  const STEP_LABELS = ["基本情報", "出走馬", "馬券"];

  return (
    <div style={{ ...S.formWrap, animation:"fadeUp .3s ease" }}>
      {/* ステップインジケーター */}
      <div style={S.stepBar}>
        {STEP_LABELS.map((lb, i) => (
          <div key={i} style={{ display:"flex", alignItems:"center", flex: i < 2 ? 1 : "none" }}>
            <div style={{ display:"flex", flexDirection:"column", alignItems:"center", gap:3 }}>
              <div style={{
                width:28, height:28, borderRadius:"50%",
                background: i === step ? "#4f7fff" : i < step ? "#a5bfff" : "#e2eaff",
                color: i <= step ? "#fff" : "#94a3b8",
                display:"flex", alignItems:"center", justifyContent:"center",
                fontWeight:700, fontSize:13, transition:"all .2s",
              }}>{i < step ? "✓" : i+1}</div>
              <div style={{ fontSize:10, color: i === step ? "#4f7fff" : "#94a3b8", fontWeight: i===step?700:400 }}>{lb}</div>
            </div>
            {i < 2 && <div style={{ flex:1, height:2, background: i < step ? "#a5bfff" : "#e2eaff", margin:"0 6px", marginBottom:14 }} />}
          </div>
        ))}
      </div>

      {/* ── STEP 0: 基本情報 ── */}
      {step === 0 && (
        <div style={{ animation:"fadeUp .25s ease" }}>
          <div style={S.section}>
            <div style={S.sectionLabel}>レース情報</div>

            <label style={S.label}>レース名 <span style={{ color:"#ef4444" }}>*</span></label>
            <input style={S.input} value={race.name} onChange={e => setR("name", e.target.value)} placeholder="例: 日本ダービー" />

            <div style={{ display:"flex", gap:10 }}>
              <div style={{ flex:1 }}>
                <label style={S.label}>競馬場</label>
                <select style={S.select} value={race.venue} onChange={e => setR("venue", e.target.value)}>
                  {VENUES.map(v => <option key={v}>{v}</option>)}
                </select>
              </div>
              <div style={{ flex:1 }}>
                <label style={S.label}>開催日</label>
                <input type="date" style={S.input} value={race.date} onChange={e => setR("date", e.target.value)} />
              </div>
            </div>
          </div>

          <div style={{ display:"flex", gap:10, marginBottom:24 }}>
            <button onClick={onCancel} style={S.cancelBtn}>戻る</button>
            <button onClick={goStep1} style={S.saveBtn}>次へ　→</button>
          </div>
        </div>
      )}

      {/* ── STEP 1: 出走馬登録 ── */}
      {step === 1 && (
        <div style={{ animation:"fadeUp .25s ease" }}>
          <div style={S.section}>
            <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:12 }}>
              <div style={S.sectionLabel}>出走馬　{horses.length}頭</div>
              <button onClick={addHorse} style={S.addBtn}>＋ 追加</button>
            </div>

            {horses.map((h) => (
              <div key={h.id} style={S.horseRow}>
                <div style={S.horseNumBadge}>{h.num}</div>
                <input
                  style={{ ...S.input, flex:1, margin:0 }}
                  value={h.name}
                  onChange={e => updateHorseName(h.id, e.target.value)}
                  placeholder={`${h.num}番の馬名`}
                />
                {horses.length > 1 && (
                  <button onClick={() => removeHorse(h.id)} style={S.horseRemoveBtn}>✕</button>
                )}
              </div>
            ))}
          </div>

          <div style={{ display:"flex", gap:10, marginBottom:24 }}>
            <button onClick={() => setStep(0)} style={S.cancelBtn}>← 戻る</button>
            <button onClick={goStep2} style={S.saveBtn}>次へ　→</button>
          </div>
        </div>
      )}

      {/* ── STEP 2: 馬券登録 ── */}
      {step === 2 && (
        <div style={{ animation:"fadeUp .25s ease" }}>
          <div style={S.section}>
            <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:10 }}>
              <div style={S.sectionLabel}>馬券　{tickets.length}件</div>
              <button onClick={() => setTickets(t => [...t, emptyTicket()])} style={S.addBtn}>＋ 追加</button>
            </div>

            {tickets.length === 0 && (
              <div style={S.emptyBox}>馬券を追加してください</div>
            )}

            {tickets.map((t, i) => (
              <TicketEditor
                key={t.id}
                ticket={t}
                index={i}
                horses={horses.filter(h => h.name.trim())}
                onChange={(upd) => setTickets(ts => ts.map(x => x.id === t.id ? { ...x, ...upd } : x))}
                onRemove={() => setTickets(ts => ts.filter(x => x.id !== t.id))}
              />
            ))}
          </div>

          <div style={{ display:"flex", gap:10, marginBottom:24 }}>
            <button onClick={() => setStep(1)} style={S.cancelBtn}>← 戻る</button>
            <button onClick={save} style={S.saveBtn}>💾 保存</button>
          </div>
        </div>
      )}
    </div>
  );
}

// ── 馬券エディター ─────────────────────────────────────────────────
function TicketEditor({ ticket, index, horses, onChange, onRemove }) {
  const need = TICKET_HORSE_COUNT[ticket.type] ?? 1;
  const selected = ticket.selectedHorses || [];

  const toggleHorse = (horse) => {
    const already = selected.find(s => s.id === horse.id);
    if (already) {
      onChange({ selectedHorses: selected.filter(s => s.id !== horse.id) });
    } else {
      if (selected.length >= need) {
        // 最大数超えたら先頭を外して追加
        onChange({ selectedHorses: [...selected.slice(1), horse] });
      } else {
        onChange({ selectedHorses: [...selected, horse] });
      }
    }
  };

  const selectedLabel = selected.length > 0
    ? selected.map(h => `${h.num}.${h.name}`).join(" → ")
    : "馬を選択してください";

  return (
    <div style={S.ticketBox}>
      {/* ヘッダー */}
      <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:10 }}>
        <span style={S.ticketNum}>馬券 {index + 1}</span>
        <button onClick={onRemove} style={S.removeBtn}>✕ 削除</button>
      </div>

      {/* 券種選択 */}
      <div style={{ marginBottom:10 }}>
        <div style={S.smallLabel}>券種</div>
        <div style={S.typeGrid}>
          {TICKET_TYPES.map(tp => (
            <button key={tp} onClick={() => onChange({ type: tp, selectedHorses: [] })}
              style={{ ...S.typeBtn, ...(ticket.type === tp ? S.typeBtnActive : {}) }}>
              {tp}
            </button>
          ))}
        </div>
      </div>

      {/* 馬選択 */}
      <div style={{ marginBottom:10 }}>
        <div style={S.smallLabel}>
          出走馬を選択　<span style={{ color:"#4f7fff" }}>（{need}頭選択）</span>
        </div>
        {horses.length === 0 ? (
          <div style={{ fontSize:12, color:"#94a3b8" }}>出走馬が登録されていません</div>
        ) : (
          <div style={S.horseGrid}>
            {horses.map(h => {
              const idx   = selected.findIndex(s => s.id === h.id);
              const isOn  = idx >= 0;
              const order = isOn ? idx + 1 : null;
              return (
                <button key={h.id} onClick={() => toggleHorse(h)}
                  style={{ ...S.horsePick, ...(isOn ? S.horsePickOn : {}) }}>
                  {isOn && need > 1 && <span style={S.horsePickOrder}>{order}</span>}
                  <span style={S.horsePickNum}>{h.num}</span>
                  <span style={S.horsePickName}>{h.name}</span>
                </button>
              );
            })}
          </div>
        )}
        {/* 選択中表示 */}
        <div style={S.selectedLabel}>{selectedLabel}</div>
      </div>

      {/* 金額 */}
      <div style={{ display:"flex", gap:8 }}>
        <div style={{ flex:1 }}>
          <div style={S.smallLabel}>購入金額 (円)</div>
          <input type="number" inputMode="numeric" style={S.input}
            value={ticket.amount} placeholder="100"
            onChange={e => onChange({ amount: e.target.value })} />
        </div>
        <div style={{ flex:1 }}>
          <div style={S.smallLabel}>払戻金額 (円)</div>
          <input type="number" inputMode="numeric" style={S.input}
            value={ticket.return} placeholder="0"
            onChange={e => onChange({ return: e.target.value })} />
        </div>
      </div>
    </div>
  );
}

// ════════════════════════════════════════════════════════════════════
// 収支統計
// ════════════════════════════════════════════════════════════════════
function Stats({ races }) {
  const [mode, setMode] = useState("month");

  const totalBet  = races.reduce((s,r) => s + r.tickets.reduce((ss,t) => ss+(Number(t.amount)||0), 0), 0);
  const totalRet  = races.reduce((s,r) => s + r.tickets.reduce((ss,t) => ss+(Number(t.return)||0), 0), 0);
  const totalDiff = totalRet - totalBet;

  const byPeriod = {};
  races.forEach(r => {
    const d   = new Date(r.date);
    const key = mode === "month"
      ? `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}`
      : `${d.getFullYear()}`;
    if (!byPeriod[key]) byPeriod[key] = { bet:0, ret:0, count:0 };
    r.tickets.forEach(t => {
      byPeriod[key].bet += Number(t.amount)||0;
      byPeriod[key].ret += Number(t.return)||0;
    });
    byPeriod[key].count++;
  });

  const entries = Object.entries(byPeriod).sort((a,b) => b[0].localeCompare(a[0]));

  return (
    <div style={{ ...S.formWrap, animation:"fadeUp .3s ease" }}>
      <div style={S.totalCard}>
        <div style={S.totalLabel}>通算収支</div>
        <div style={{ ...S.totalAmount, color: totalDiff >= 0 ? "#16a34a" : "#ef4444" }}>
          {totalDiff >= 0 ? "+" : ""}{fmt(totalDiff)}円
        </div>
        <div style={S.totalSub}>
          購入 {fmt(totalBet)}円　|　払戻 {fmt(totalRet)}円
          {totalBet > 0 && `　回収率 ${Math.round(totalRet/totalBet*100)}%`}
        </div>
      </div>

      <div style={{ display:"flex", gap:8, marginBottom:14 }}>
        {[["month","月別"],["year","年別"]].map(([k,l]) => (
          <button key={k} onClick={() => setMode(k)}
            style={{ ...S.toggleBtn, ...(mode===k ? S.toggleActive : {}) }}>{l}</button>
        ))}
      </div>

      {entries.length === 0
        ? <p style={{ color:"#94a3b8", fontSize:14, textAlign:"center", marginTop:24 }}>データがありません</p>
        : entries.map(([key, v]) => {
          const diff  = v.ret - v.bet;
          const label = mode === "month"
            ? `${key.slice(0,4)}年 ${MONTHS[Number(key.slice(5))-1]}`
            : `${key}年`;
          return (
            <div key={key} style={S.statRow}>
              <div>
                <div style={S.statPeriod}>{label}</div>
                <div style={S.statMeta}>
                  {v.count}レース
                  {v.bet > 0 && `　回収率 ${Math.round(v.ret/v.bet*100)}%`}
                </div>
              </div>
              <div style={{ textAlign:"right" }}>
                <div style={{ ...S.statDiff, color: diff>=0?"#16a34a":"#ef4444" }}>
                  {diff>=0?"+":""}{fmt(diff)}円
                </div>
                <div style={S.statSub}>購入 {fmt(v.bet)} / 払戻 {fmt(v.ret)}</div>
              </div>
            </div>
          );
        })
      }
    </div>
  );
}

// ════════════════════════════════════════════════════════════════════
// スタイル
// ════════════════════════════════════════════════════════════════════
const S = {
  app: {
    minHeight:"100dvh", background:"#f0f4ff", color:"#1e293b",
    fontFamily:"'Noto Sans JP','Hiragino Kaku Gothic ProN',sans-serif",
    display:"flex", flexDirection:"column", maxWidth:480, margin:"0 auto",
  },
  header: {
    background:"linear-gradient(135deg,#4f7fff,#7ba8ff)",
    padding:"13px 16px", display:"flex", justifyContent:"space-between", alignItems:"center",
    position:"sticky", top:0, zIndex:100,
    boxShadow:"0 4px 20px rgba(79,127,255,0.32)",
  },
  logoBox: {
    background:"rgba(255,255,255,0.22)", borderRadius:12,
    width:42, height:42, display:"flex", alignItems:"center", justifyContent:"center", fontSize:24,
  },
  headerTitle: { fontFamily:"'Noto Serif JP',serif", fontWeight:700, fontSize:17, color:"#fff", lineHeight:1.2 },
  headerSub:   { fontSize:11, color:"rgba(255,255,255,0.78)", marginTop:1 },
  upBtn: {
    background:"#fff", color:"#4f7fff", border:"none", borderRadius:10,
    padding:"7px 14px", fontWeight:700, fontSize:13, cursor:"pointer",
    boxShadow:"0 2px 8px rgba(0,0,0,0.12)", fontFamily:"inherit",
  },
  syncMsg: { fontSize:12, color:"#fff", fontWeight:600, background:"rgba(255,255,255,0.2)", borderRadius:6, padding:"3px 8px" },
  main: { flex:1, overflowY:"auto", paddingBottom:80 },
  nav: {
    position:"fixed", bottom:0, left:"50%", transform:"translateX(-50%)",
    width:"100%", maxWidth:480, background:"#fff",
    borderTop:"1px solid #e8eeff", display:"flex", zIndex:100,
    boxShadow:"0 -4px 20px rgba(79,127,255,0.1)",
  },
  navBtn: {
    flex:1, border:"none", background:"transparent", color:"#94a3b8",
    padding:"10px 4px", cursor:"pointer",
    display:"flex", flexDirection:"column", alignItems:"center", gap:2,
    fontSize:10, fontFamily:"inherit", fontWeight:600,
  },
  navIcon: {
    fontSize:22, width:36, height:36,
    display:"flex", alignItems:"center", justifyContent:"center",
    borderRadius:10, transition:"background .15s",
  },
  navIconActive: { background:"#eff4ff" },
  navActive: { color:"#4f7fff" },

  // カード
  card: {
    background:"#fff", borderRadius:18, marginBottom:12,
    border:"1px solid #e8eeff", overflow:"hidden",
    boxShadow:"0 2px 14px rgba(79,127,255,0.09)",
  },
  cardHead: { padding:"14px 16px", display:"flex", alignItems:"center", gap:4, cursor:"pointer" },
  cardLeft: { flex:1, minWidth:0 },
  venueChip: {
    display:"inline-block", background:"#eff4ff", color:"#4f7fff",
    fontSize:10, fontWeight:700, borderRadius:6, padding:"2px 7px",
    marginBottom:5, letterSpacing:0.5,
  },
  cardName: { fontWeight:700, fontSize:15, color:"#1e293b", marginBottom:3, whiteSpace:"nowrap", overflow:"hidden", textOverflow:"ellipsis" },
  cardMeta: { fontSize:11, color:"#94a3b8" },
  diffBadge: { display:"inline-block", borderRadius:8, padding:"3px 10px", fontSize:13, fontWeight:700 },
  cardBody: { padding:"0 16px 14px", borderTop:"1px solid #f1f5ff" },
  subLabel: { fontSize:11, fontWeight:700, color:"#4f7fff", letterSpacing:0.8, marginBottom:6, marginTop:12 },

  horseTag: {
    display:"flex", alignItems:"center", gap:5,
    background:"#eff4ff", border:"1px solid #c7d9ff",
    borderRadius:8, padding:"4px 10px",
  },
  horseTagNum: { fontWeight:800, fontSize:12, color:"#4f7fff", minWidth:16, textAlign:"center" },
  horseTagName: { fontSize:13, color:"#1e293b", fontWeight:500 },

  table: { width:"100%", borderCollapse:"collapse", fontSize:12.5, marginBottom:8, marginTop:6 },
  th: { textAlign:"left", color:"#94a3b8", padding:"7px 8px", fontSize:11, fontWeight:700 },
  td: { padding:"7px 8px", color:"#334155", verticalAlign:"middle" },
  typeChip: {
    background:"#eff4ff", border:"1px solid #c7d9ff",
    borderRadius:6, padding:"2px 7px", fontSize:11, color:"#4f7fff", fontWeight:700,
  },
  editBtn: {
    flex:1, background:"#eff4ff", border:"1.5px solid #c7d9ff", color:"#4f7fff",
    borderRadius:10, padding:"8px", cursor:"pointer", fontSize:13, fontWeight:700, fontFamily:"inherit",
  },
  delBtn: {
    flex:1, background:"#fff5f5", border:"1.5px solid #fecaca", color:"#ef4444",
    borderRadius:10, padding:"8px", cursor:"pointer", fontSize:13, fontWeight:700, fontFamily:"inherit",
  },

  // フォーム共通
  formWrap: { padding:"16px 14px 0" },
  section: {
    background:"#fff", borderRadius:16, border:"1px solid #e8eeff",
    padding:"14px", marginBottom:14,
    boxShadow:"0 1px 8px rgba(79,127,255,0.07)",
  },
  sectionLabel: { fontSize:11, fontWeight:700, color:"#4f7fff", letterSpacing:1, textTransform:"uppercase" },
  label: { display:"block", fontSize:12, color:"#64748b", marginBottom:5, marginTop:12, fontWeight:600 },
  smallLabel: { display:"block", fontSize:11, color:"#64748b", marginBottom:6, fontWeight:600 },
  input: {
    width:"100%", background:"#f8faff", border:"1.5px solid #e2eaff",
    borderRadius:10, color:"#1e293b", padding:"10px 12px", fontSize:14,
    transition:"border-color .15s, box-shadow .15s",
  },
  select: {
    width:"100%", background:"#f8faff", border:"1.5px solid #e2eaff",
    borderRadius:10, color:"#1e293b", padding:"10px 12px", fontSize:14,
  },
  addBtn: {
    background:"#4f7fff", color:"#fff", border:"none", borderRadius:9,
    padding:"7px 14px", fontWeight:700, fontSize:13, cursor:"pointer",
    fontFamily:"inherit", boxShadow:"0 2px 8px rgba(79,127,255,0.32)",
  },
  saveBtn: {
    flex:2, background:"linear-gradient(135deg,#4f7fff,#7ba8ff)",
    color:"#fff", border:"none", borderRadius:12, padding:"14px",
    fontWeight:800, fontSize:15, cursor:"pointer", fontFamily:"inherit",
    boxShadow:"0 4px 16px rgba(79,127,255,0.38)",
  },
  cancelBtn: {
    flex:1, background:"#fff", color:"#64748b", border:"1.5px solid #e2eaff",
    borderRadius:12, padding:"14px", fontSize:14, cursor:"pointer",
    fontFamily:"inherit", fontWeight:600,
  },
  emptyBox: {
    textAlign:"center", color:"#cbd5e1", fontSize:13,
    padding:"20px 0", background:"#fafbff",
    borderRadius:10, border:"1.5px dashed #e2eaff",
  },

  // ステップバー
  stepBar: { display:"flex", alignItems:"flex-start", marginBottom:20 },

  // 出走馬登録
  horseRow: {
    display:"flex", alignItems:"center", gap:8, marginBottom:8,
  },
  horseNumBadge: {
    width:32, height:32, borderRadius:8,
    background:"#4f7fff", color:"#fff",
    display:"flex", alignItems:"center", justifyContent:"center",
    fontWeight:800, fontSize:14, flexShrink:0,
  },
  horseRemoveBtn: {
    background:"#fff5f5", border:"1px solid #fecaca", color:"#ef4444",
    borderRadius:8, width:32, height:32,
    display:"flex", alignItems:"center", justifyContent:"center",
    cursor:"pointer", fontSize:13, fontWeight:700, flexShrink:0,
    fontFamily:"inherit",
  },

  // 馬券エディター
  ticketBox: {
    background:"#f8faff", borderRadius:14,
    border:"1px solid #e8eeff", padding:"12px", marginBottom:12,
  },
  ticketNum: { fontSize:12, fontWeight:700, color:"#4f7fff" },
  removeBtn: {
    background:"#fff5f5", border:"1px solid #fecaca", color:"#ef4444",
    borderRadius:8, padding:"4px 10px", cursor:"pointer",
    fontSize:12, fontFamily:"inherit", fontWeight:600,
  },

  // 券種グリッド
  typeGrid: { display:"flex", flexWrap:"wrap", gap:6 },
  typeBtn: {
    background:"#fff", border:"1.5px solid #e2eaff", color:"#64748b",
    borderRadius:8, padding:"6px 10px", fontSize:12, fontWeight:600,
    cursor:"pointer", fontFamily:"inherit",
  },
  typeBtnActive: { background:"#eff4ff", border:"1.5px solid #4f7fff", color:"#4f7fff" },

  // 馬選択グリッド
  horseGrid: { display:"flex", flexWrap:"wrap", gap:6, marginBottom:8 },
  horsePick: {
    display:"flex", flexDirection:"column", alignItems:"center",
    background:"#fff", border:"1.5px solid #e2eaff",
    borderRadius:10, padding:"6px 8px", minWidth:56,
    cursor:"pointer", fontFamily:"inherit", position:"relative",
    transition:"all .15s",
  },
  horsePickOn: {
    background:"#eff4ff", border:"1.5px solid #4f7fff",
    boxShadow:"0 2px 8px rgba(79,127,255,0.2)",
  },
  horsePickOrder: {
    position:"absolute", top:-6, right:-6,
    background:"#4f7fff", color:"#fff",
    width:16, height:16, borderRadius:"50%",
    fontSize:10, fontWeight:800,
    display:"flex", alignItems:"center", justifyContent:"center",
  },
  horsePickNum:  { fontWeight:800, fontSize:14, color:"#4f7fff", lineHeight:1.2 },
  horsePickName: { fontSize:10, color:"#334155", fontWeight:500, marginTop:2, maxWidth:52, textAlign:"center", overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" },

  selectedLabel: {
    background:"#fff", border:"1.5px solid #c7d9ff", borderRadius:10,
    padding:"8px 12px", fontSize:13, color:"#4f7fff", fontWeight:600, minHeight:36,
    display:"flex", alignItems:"center",
  },

  // 統計
  totalCard: {
    background:"linear-gradient(135deg,#4f7fff,#7ba8ff)",
    borderRadius:18, padding:"24px 20px",
    marginBottom:16, textAlign:"center",
    boxShadow:"0 6px 24px rgba(79,127,255,0.32)",
  },
  totalLabel: { fontSize:12, fontWeight:600, color:"rgba(255,255,255,0.8)", letterSpacing:1, marginBottom:8 },
  totalAmount: {
    fontSize:36, fontWeight:800, fontFamily:"'Noto Serif JP',serif",
    background:"#fff", WebkitBackgroundClip:"text", WebkitTextFillColor:"transparent", marginBottom:8,
  },
  totalSub: { fontSize:12, color:"rgba(255,255,255,0.82)" },
  toggleBtn: {
    flex:1, background:"#fff", border:"1.5px solid #e2eaff", color:"#64748b",
    borderRadius:10, padding:"9px", cursor:"pointer", fontSize:13,
    fontFamily:"inherit", fontWeight:600, transition:"all .15s",
  },
  toggleActive: { background:"#eff4ff", border:"1.5px solid #4f7fff", color:"#4f7fff", fontWeight:700 },
  statRow: {
    background:"#fff", borderRadius:14, border:"1px solid #e8eeff",
    padding:"14px 16px", marginBottom:10,
    display:"flex", justifyContent:"space-between", alignItems:"center",
    boxShadow:"0 1px 8px rgba(79,127,255,0.06)",
  },
  statPeriod: { fontWeight:700, fontSize:14, color:"#1e293b", marginBottom:3 },
  statMeta:   { fontSize:11, color:"#94a3b8" },
  statDiff:   { fontWeight:800, fontSize:17, marginBottom:3 },
  statSub:    { fontSize:11, color:"#94a3b8" },
  spinner: {
    width:44, height:44, border:"3px solid #e2eaff",
    borderTop:"3px solid #4f7fff", borderRadius:"50%",
    animation:"spin 1s linear infinite",
  },
};
