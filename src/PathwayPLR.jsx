import { useState } from "react";
import * as XLSX from "xlsx";

const SALARY_LEVELS = [
  { label: "Nível I",   min: 1400,  max: 2500,  peso: 1.0 },
  { label: "Nível II",  min: 2501,  max: 3800,  peso: 1.2 },
  { label: "Nível III", min: 3801,  max: 6030,  peso: 1.5 },
  { label: "Nível IV",  min: 6031,  max: 8967,  peso: 1.8 },
  { label: "Nível V",   min: 8968,  max: 15000, peso: 2.3 },
  { label: "Nível VI",  min: 15001, max: 32000, peso: 3.0 },
];

const TENURE_MULTIPLIERS = [
  { label: "0 – 1 ano",   min: 0, max: 1,   mult: 13  },
  { label: "1 – 2 anos",  min: 1, max: 2,   mult: 21  },
  { label: "2 – 4 anos",  min: 2, max: 4,   mult: 34  },
  { label: "4 – 6 anos",  min: 4, max: 6,   mult: 55  },
  { label: "6 – 8 anos",  min: 6, max: 8,   mult: 89  },
  { label: "8+ anos",     min: 8, max: 999, mult: 144 },
];

const TEAM_COLORS = ["#3a9bd5","#e8734a","#4ab88f","#a06cd5","#e8c34a","#d54a7a","#4ad5c3","#8fd53a"];

function getPesoBase(salary) {
  const lvl = SALARY_LEVELS.find((l) => salary >= l.min && salary <= l.max);
  return lvl ? lvl.peso : null;
}
function getMultiplicador(tenure) {
  const t = TENURE_MULTIPLIERS.find((t) => tenure >= t.min && tenure < t.max);
  return t ? t.mult : 144;
}
function getLevelLabel(salary) {
  const lvl = SALARY_LEVELS.find((l) => salary >= l.min && salary <= l.max);
  return lvl ? lvl.label : "—";
}
function getTenureLabel(tenure) {
  const t = TENURE_MULTIPLIERS.find((t) => tenure >= t.min && tenure < t.max);
  return t ? t.label : "8+ anos";
}

const fmt = (v) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const pct = (v) => `${(v * 100).toFixed(1)}%`;

const DEFAULT_TEAMS = [
  { id: 1, nome: "Produto", peerScore: 72 },
  { id: 2, nome: "Engenharia", peerScore: 65 },
];

const DEFAULT_COLLABS = [
  { id: 1, nome: "Ana Silva",    salario: 4500, tempoCasa: 2.5, pctIndividual: 90,  teamId: 1 },
  { id: 2, nome: "Bruno Costa",  salario: 7200, tempoCasa: 4.0, pctIndividual: 80,  teamId: 1 },
  { id: 3, nome: "Carla Mendes", salario: 3200, tempoCasa: 1.2, pctIndividual: 100, teamId: 2 },
  { id: 4, nome: "Diego Ramos",  salario: 9500, tempoCasa: 6.5, pctIndividual: 75,  teamId: 2 },
];

export default function PathwayPLR() {
  const [lucro, setLucro]   = useState(500000);
  const [pctPLR, setPctPLR] = useState(8);
  const [objExpansao,   setObjExpansao]   = useState(true);
  const [objSatisfacao, setObjSatisfacao] = useState(true);
  const [objEficiencia, setObjEficiencia] = useState(true);
  const [teams, setTeams]       = useState(DEFAULT_TEAMS);
  const [nextTeamId, setNextTeamId] = useState(3);
  const [collabs, setCollabs]   = useState(DEFAULT_COLLABS);
  const [nextId, setNextId]     = useState(5);
  const [activeTab, setActiveTab] = useState("empresa");

  const totalPLR      = lucro * (pctPLR / 100);
  const poolEmpresa   = totalPLR * 0.40;
  const poolTime      = totalPLR * 0.30;
  const poolIndividual = totalPLR * 0.30;
  const empresaOk     = objExpansao && objSatisfacao && objEficiencia;
  const pctEmpresa    = empresaOk ? 1.0 : 0.0;

  const getTeam = (teamId) => teams.find((t) => t.id === teamId);
  const getTeamColor = (teamId) => {
    const idx = teams.findIndex((t) => t.id === teamId);
    return TEAM_COLORS[idx % TEAM_COLORS.length] || "#89b4d4";
  };

  const results = collabs.map((c) => {
    const pesoBase = getPesoBase(c.salario);
    if (!pesoBase) return { ...c, valid: false };
    const team    = getTeam(c.teamId);
    const pctTime = team ? Math.min(team.peerScore / 80, 1.0) : 0;
    const mult      = getMultiplicador(c.tempoCasa);
    const pesoFinal = pesoBase * mult;
    const perfInd   = c.pctIndividual / 100;
    const perfTotal = 0.40 * pctEmpresa + 0.30 * pctTime + 0.30 * perfInd;
    return { ...c, valid: true, pesoBase, mult, pesoFinal, perfInd, pctTime, perfTotal,
      teamNome: team ? team.nome : "—", levelLabel: getLevelLabel(c.salario), tenureLabel: getTenureLabel(c.tempoCasa) };
  });

  const validResults = results.filter((r) => r.valid);

  // Cada pool é distribuído de forma independente:
  // Pool Empresa → proporcional ao pesoFinal (só libera se empresaOk)
  // Pool Time    → proporcional ao pesoFinal × pctTime do colaborador
  // Pool Ind     → proporcional ao pesoFinal × % individual
  const totalPesoEmpresa = validResults.reduce((s, r) => s + r.pesoFinal, 0);
  const totalPesoTime    = validResults.reduce((s, r) => s + r.pesoFinal * r.pctTime, 0);
  const totalPesoInd     = validResults.reduce((s, r) => s + r.pesoFinal * r.perfInd, 0);

  const finalResults = results.map((r) => {
    if (!r.valid) return { ...r, plr: 0, plrEmpresa: 0, plrTime: 0, plrInd: 0 };
    const plrEmpresa = (empresaOk && totalPesoEmpresa > 0)
      ? (r.pesoFinal / totalPesoEmpresa) * poolEmpresa : 0;
    const plrTime = totalPesoTime > 0
      ? (r.pesoFinal * r.pctTime / totalPesoTime) * poolTime : 0;
    const plrInd = totalPesoInd > 0
      ? (r.pesoFinal * r.perfInd / totalPesoInd) * poolIndividual : 0;
    const plr = plrEmpresa + plrTime + plrInd;
    return { ...r, plr, plrEmpresa, plrTime, plrInd };
  });

  const addTeam = () => {
    setTeams([...teams, { id: nextTeamId, nome: `Time ${nextTeamId}`, peerScore: 60 }]);
    setNextTeamId(nextTeamId + 1);
  };
  const removeTeam = (id) => {
    setTeams(teams.filter((t) => t.id !== id));
    setCollabs(collabs.map((c) => c.teamId === id ? { ...c, teamId: null } : c));
  };
  const updateTeam = (id, field, value) =>
    setTeams(teams.map((t) => (t.id === id ? { ...t, [field]: value } : t)));

  const addCollab = () => {
    const defaultTeam = teams[0]?.id || null;
    setCollabs([...collabs, { id: nextId, nome: `Colaborador ${nextId}`, salario: 3000, tempoCasa: 2, pctIndividual: 80, teamId: defaultTeam }]);
    setNextId(nextId + 1);
  };
  const removeCollab = (id) => setCollabs(collabs.filter((c) => c.id !== id));
  const updateCollab = (id, field, value) =>
    setCollabs(collabs.map((c) => (c.id === id ? { ...c, [field]: value } : c)));

  const exportExcel = () => {
    const wb = XLSX.utils.book_new();
    const wsParams = XLSX.utils.aoa_to_sheet([
      ["PARÂMETROS GERAIS DO PLR – PWAY"], [],
      ["Lucro Líquido", lucro], ["% do PLR", pctPLR / 100], ["Pool Total PLR", totalPLR], [],
      ["DISTRIBUIÇÃO DOS POOLS"],
      ["Pool Empresa (40%)", poolEmpresa], ["Pool Time (30%)", poolTime], ["Pool Individual (30%)", poolIndividual], [],
      ["OBJETIVOS DA EMPRESA"],
      ["Expansão de Mercado",    objExpansao   ? "✓ Atingido" : "✗ Não Atingido"],
      ["Satisfação e Retenção",  objSatisfacao ? "✓ Atingido" : "✗ Não Atingido"],
      ["Eficiência Operacional", objEficiencia ? "✓ Atingido" : "✗ Não Atingido"],
      ["Status Geral", empresaOk ? "✓ Todos atingidos – pool liberado" : "✗ Algum não atingido – pool bloqueado"],
    ]);
    wsParams["!cols"] = [{ wch: 38 }, { wch: 32 }];
    XLSX.utils.book_append_sheet(wb, wsParams, "Parâmetros Gerais");

    const teamsHeaders = ["Time", "Pontuação de Pares", "Pontuação Máxima", "% Atingida", "Nº Colaboradores"];
    const teamsRows = teams.map((t) => [t.nome, t.peerScore, 80, t.peerScore / 80, collabs.filter((c) => c.teamId === t.id).length]);
    const wsTeams = XLSX.utils.aoa_to_sheet([teamsHeaders, ...teamsRows]);
    wsTeams["!cols"] = [{ wch: 22 }, { wch: 20 }, { wch: 18 }, { wch: 14 }, { wch: 18 }];
    XLSX.utils.book_append_sheet(wb, wsTeams, "Times e Avaliações");

    const collabHeaders = ["Nome", "Time", "Salário (R$)", "Nível", "Tempo de Casa (anos)", "Faixa de Tempo", "% Obj. Individuais"];
    const collabRows = collabs.map((c) => {
      const team = getTeam(c.teamId);
      return [c.nome, team ? team.nome : "—", c.salario, getLevelLabel(c.salario), c.tempoCasa, getTenureLabel(c.tempoCasa), c.pctIndividual / 100];
    });
    const wsCollabs = XLSX.utils.aoa_to_sheet([collabHeaders, ...collabRows]);
    wsCollabs["!cols"] = [{ wch: 22 }, { wch: 16 }, { wch: 14 }, { wch: 12 }, { wch: 20 }, { wch: 18 }, { wch: 20 }];
    XLSX.utils.book_append_sheet(wb, wsCollabs, "Colaboradores");

    const resultHeaders = ["Nome","Time","Salário (R$)","Nível","Tempo de Casa","Peso Base","Multiplicador","Peso Final","PLR Empresa (R$)","PLR Time (R$)","PLR Individual (R$)","PLR Total (R$)"];
    const resultRows = finalResults.map((r) => r.valid
      ? [r.nome, r.teamNome, r.salario, r.levelLabel, r.tempoCasa, r.pesoBase, r.mult, r.pesoFinal, r.plrEmpresa, r.plrTime, r.plrInd, r.plr]
      : [r.nome, "—", r.salario, "—", r.tempoCasa, "—", "—", "—", 0, 0, 0, 0]);
    const totalDist = finalResults.reduce((s, r) => s + (r.plr || 0), 0);
    const wsResult = XLSX.utils.aoa_to_sheet([resultHeaders, ...resultRows, [], ["","","","","","","","","","","TOTAL DISTRIBUÍDO", totalDist]]);
    wsResult["!cols"] = [{ wch: 22 },{ wch: 16 },{ wch: 14 },{ wch: 12 },{ wch: 16 },{ wch: 12 },{ wch: 14 },{ wch: 12 },{ wch: 18 },{ wch: 16 },{ wch: 20 },{ wch: 14 }];
    XLSX.utils.book_append_sheet(wb, wsResult, "Resultado Final");

    XLSX.writeFile(wb, `PLR_Pway_${new Date().toLocaleDateString("pt-BR").replace(/\//g, "-")}.xlsx`);
  };

  const tabs = [
    { id: "empresa", label: "🏢 Empresa" },
    { id: "times",   label: "👥 Times" },
    { id: "colabs",  label: "👤 Colaboradores" },
    { id: "result",  label: "💰 Resultado" },
  ];

  return (
    <div style={styles.root}>
      <header style={styles.header}>
        <div style={styles.logo}><span style={styles.logoP}>P</span><span style={styles.logoWay}>way</span></div>
        <div>
          <h1 style={styles.title}>Calculadora PLR</h1>
          <p style={styles.subtitle}>Programa de Participação nos Lucros e Resultados</p>
        </div>
        <div style={styles.headerRight}>
          <div style={styles.totalBadge}>
            <span style={styles.totalLabel}>PLR Total</span>
            <span style={styles.totalValue}>{fmt(totalPLR)}</span>
          </div>
          <button style={styles.exportBtn} onClick={exportExcel}>⬇ Exportar Excel</button>
        </div>
      </header>

      <nav style={styles.tabBar}>
        {tabs.map((t) => (
          <button key={t.id} style={{ ...styles.tab, ...(activeTab === t.id ? styles.tabActive : {}) }} onClick={() => setActiveTab(t.id)}>
            {t.label}
          </button>
        ))}
      </nav>

      <main style={styles.main}>

        {activeTab === "empresa" && (
          <div>
            <h2 style={styles.sectionTitle}>Parâmetros da Empresa</h2>
            <div style={styles.grid2}>
              <Label label="Lucro Líquido (R$)">
                <NumInput value={lucro} onChange={setLucro} min={0} step={10000} prefix="R$" />
              </Label>
              <Label label={`Percentual do PLR: ${pctPLR}%`}>
                <input type="range" min={5} max={10} step={0.5} value={pctPLR} onChange={(e) => setPctPLR(Number(e.target.value))} style={styles.slider} />
                <div style={styles.sliderLabels}><span>5%</span><span>10%</span></div>
              </Label>
            </div>
            <div style={styles.poolCards}>
              {[
                { label: "Objetivos da Empresa", pct: "40%", val: poolEmpresa, color: "#e8734a" },
                { label: "Objetivos do Time",    pct: "30%", val: poolTime,    color: "#3a9bd5" },
                { label: "Objetivos Pessoais",   pct: "30%", val: poolIndividual, color: "#4ab88f" },
              ].map((p) => (
                <div key={p.label} style={{ ...styles.poolCard, borderTopColor: p.color }}>
                  <span style={{ ...styles.poolPct, color: p.color }}>{p.pct}</span>
                  <span style={styles.poolVal}>{fmt(p.val)}</span>
                  <span style={styles.poolLabel}>{p.label}</span>
                </div>
              ))}
            </div>
            <h2 style={{ ...styles.sectionTitle, marginTop: 32 }}>Macro-Objetivos da Empresa</h2>
            <p style={styles.hint}>Todos os 3 precisam ser atingidos para liberar os 40% do pool empresa.</p>
            {[
              { key: "expansao", val: objExpansao, set: setObjExpansao, title: "Expansão de Mercado", meta: "2 novos clientes em regiões existentes ou 1 cliente em nova região (mín. R$100k/ano cada)" },
              { key: "satisf",   val: objSatisfacao, set: setObjSatisfacao, title: "Satisfação e Retenção do Cliente", meta: "Nota média ≥ 4.5/5 e taxa de retenção ≥ 90%" },
              { key: "efic",     val: objEficiencia, set: setObjEficiencia, title: "Eficiência Operacional", meta: "IE = (Horas Executadas / Nº Colaboradores) × (Satisfação/5) ≥ 100" },
            ].map((o) => (
              <div key={o.key} style={{ ...styles.objCard, borderColor: o.val ? "#4ab88f" : "#e8734a" }}>
                <div style={styles.objRow}>
                  <button onClick={() => o.set(!o.val)} style={{ ...styles.toggle, background: o.val ? "#4ab88f" : "#e8734a" }}>
                    {o.val ? "✓ Atingido" : "✗ Não atingido"}
                  </button>
                  <div>
                    <div style={styles.objTitle}>{o.title}</div>
                    <div style={styles.objMeta}>{o.meta}</div>
                  </div>
                </div>
              </div>
            ))}
            <div style={{ ...styles.gateResult, background: empresaOk ? "rgba(74,184,143,0.15)" : "rgba(232,115,74,0.15)", borderColor: empresaOk ? "#4ab88f" : "#e8734a" }}>
              {empresaOk ? `✓ Todos os objetivos atingidos → ${fmt(poolEmpresa)} liberados (40%)` : `✗ Algum objetivo não atingido → R$ 0 do pool empresa (40% bloqueado)`}
            </div>
          </div>
        )}

        {activeTab === "times" && (
          <div>
            <div style={styles.colabsHeader}>
              <div>
                <h2 style={styles.sectionTitle}>Times</h2>
                <p style={styles.hint}>Cadastre os times e defina a pontuação de avaliação de pares de cada um (máx. 80). Cada colaborador herda a nota do seu time.</p>
              </div>
              <button style={styles.addBtn} onClick={addTeam}>+ Novo Time</button>
            </div>
            {teams.length === 0 && <div style={styles.emptyState}>Nenhum time cadastrado. Clique em "+ Novo Time" para começar.</div>}
            {teams.map((t, idx) => {
              const color   = TEAM_COLORS[idx % TEAM_COLORS.length];
              const membros = collabs.filter((c) => c.teamId === t.id);
              const pctTime = Math.min(t.peerScore / 80, 1.0);
              return (
                <div key={t.id} style={{ ...styles.teamCard, borderLeftColor: color }}>
                  <div style={styles.teamCardHeader}>
                    <div style={{ display: "flex", alignItems: "center", gap: 10, flex: 1 }}>
                      <div style={{ ...styles.teamDot, background: color }} />
                      <input value={t.nome} onChange={(e) => updateTeam(t.id, "nome", e.target.value)} style={styles.nameInput} placeholder="Nome do time" />
                    </div>
                    <button style={styles.removeBtn} onClick={() => removeTeam(t.id)}>✕</button>
                  </div>
                  <div style={styles.teamBody}>
                    <div style={{ flex: 1 }}>
                      <Label label={`Pontuação de Avaliação de Pares: ${t.peerScore} / 80`}>
                        <input type="range" min={0} max={80} step={1} value={t.peerScore}
                          onChange={(e) => updateTeam(t.id, "peerScore", Number(e.target.value))}
                          style={{ ...styles.slider, accentColor: color }} />
                        <div style={styles.sliderLabels}><span>0</span><span>80</span></div>
                      </Label>
                      <div style={styles.peerMeter}>
                        <div style={styles.peerBar}>
                          <div style={{ ...styles.peerFill, width: `${pctTime * 100}%`, background: color }} />
                        </div>
                      </div>
                    </div>
                    <div style={styles.teamStats}>
                      <TeamStat label="% Atingida"     value={pct(pctTime)} color={color} />
                      <TeamStat label="Membros"         value={membros.length} />
                      <TeamStat label="Valor Pool Time" value={fmt(poolTime * pctTime)} color={color} highlight />
                    </div>
                  </div>
                  {membros.length > 0 && (
                    <div style={styles.memberChips}>
                      {membros.map((m) => (
                        <span key={m.id} style={{ ...styles.memberChip, borderColor: color, color }}>{m.nome}</span>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
            <div style={styles.scaleCard}>
              <h3 style={styles.scaleTitle}>Escala Likert de Referência (16 perguntas × 5 pontos = 80 máx.)</h3>
              {[["1","Discordo totalmente","#e8734a"],["2","Discordo parcialmente","#e8a04a"],["3","Neutro","#3a9bd5"],["4","Concordo parcialmente","#5ab88f"],["5","Concordo totalmente","#4ab88f"]].map(([n,label,color]) => (
                <div key={n} style={styles.scaleRow}>
                  <span style={{ ...styles.scaleNum, background: color }}>{n}</span>
                  <span style={styles.scaleLabel}>{label}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {activeTab === "colabs" && (
          <div>
            <div style={styles.colabsHeader}>
              <div>
                <h2 style={styles.sectionTitle}>Colaboradores</h2>
                {teams.length === 0 && <p style={{ ...styles.hint, color: "#e8734a" }}>⚠ Cadastre times primeiro na aba "Times".</p>}
              </div>
              <button style={styles.addBtn} onClick={addCollab}>+ Adicionar</button>
            </div>
            {collabs.length === 0 && <div style={styles.emptyState}>Nenhum colaborador cadastrado ainda.</div>}
            {collabs.map((c) => {
              const pb        = getPesoBase(c.salario);
              const mt        = getMultiplicador(c.tempoCasa);
              const team      = getTeam(c.teamId);
              const teamColor = team ? getTeamColor(c.teamId) : "#89b4d4";
              return (
                <div key={c.id} style={styles.collabCard}>
                  <div style={styles.collabCardHeader}>
                    <input value={c.nome} onChange={(e) => updateCollab(c.id, "nome", e.target.value)} style={styles.nameInput} />
                    <button style={styles.removeBtn} onClick={() => removeCollab(c.id)}>✕</button>
                  </div>
                  <div style={{ marginBottom: 14 }}>
                    <div style={styles.label}>Time</div>
                    <div style={styles.teamPills}>
                      {teams.length === 0
                        ? <span style={{ color: "#e8734a", fontSize: 12 }}>Cadastre times primeiro</span>
                        : teams.map((t, idx) => {
                            const col      = TEAM_COLORS[idx % TEAM_COLORS.length];
                            const selected = c.teamId === t.id;
                            return (
                              <button key={t.id} onClick={() => updateCollab(c.id, "teamId", t.id)}
                                style={{ ...styles.teamPill, background: selected ? col : "rgba(255,255,255,0.05)", borderColor: col, color: selected ? "#fff" : col }}>
                                {t.nome}
                              </button>
                            );
                          })
                      }
                    </div>
                    {team && (
                      <div style={{ ...styles.badge, borderColor: teamColor, color: teamColor, background: `${teamColor}22` }}>
                        Avaliação de pares: {team.peerScore}/80 ({pct(team.peerScore / 80)})
                      </div>
                    )}
                  </div>
                  <div style={styles.grid3}>
                    <Label label="Salário (R$)">
                      <NumInput value={c.salario} onChange={(v) => updateCollab(c.id, "salario", v)} min={1400} max={32000} step={100} prefix="R$" />
                      <div style={styles.badge}>{getLevelLabel(c.salario)} · Peso {pb ?? "?"}</div>
                    </Label>
                    <Label label="Tempo de Casa (anos)">
                      <NumInput value={c.tempoCasa} onChange={(v) => updateCollab(c.id, "tempoCasa", v)} min={0} max={40} step={0.5} suffix=" anos" />
                      <div style={styles.badge}>{getTenureLabel(c.tempoCasa)} · Mult. {mt}x</div>
                    </Label>
                    <Label label={`% Objetivos Individuais: ${c.pctIndividual}%`}>
                      <input type="range" min={0} max={100} step={5} value={c.pctIndividual}
                        onChange={(e) => updateCollab(c.id, "pctIndividual", Number(e.target.value))} style={styles.slider} />
                      <div style={styles.sliderLabels}><span>0%</span><span>100%</span></div>
                    </Label>
                  </div>
                  {pb && (
                    <div style={styles.collabFoot}>
                      <span>Peso Final: <strong>{(pb * mt).toFixed(0)}</strong></span>
                      <span>= Peso Base {pb} × Multiplicador {mt}</span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {activeTab === "result" && (
          <div>
            <h2 style={styles.sectionTitle}>Resultado do PLR</h2>
            <div style={styles.summaryGrid}>
              <SumCard label="Lucro Líquido"       value={fmt(lucro)} />
              <SumCard label="% PLR"               value={`${pctPLR}%`} />
              <SumCard label="Pool Total"           value={fmt(totalPLR)} highlight />
              <SumCard label="Objetivos Empresa"    value={empresaOk ? "✓ Atingidos" : "✗ Não Atingidos"} status={empresaOk} />
              <SumCard label="Times"                value={teams.length} />
              <SumCard label="Total Distribuído"    value={fmt(finalResults.reduce((s,r) => s+(r.plr||0),0))} highlight={empresaOk} status={!empresaOk ? false : undefined} />
            </div>
            {!empresaOk && (
              <div style={{ ...styles.gateResult, background: "rgba(232,115,74,0.12)", borderColor: "#e8734a", marginBottom: 20 }}>
                ❌ Objetivos da empresa não atingidos → <strong>{fmt(poolEmpresa)}</strong> (40%) não serão distribuídos. Apenas os pools de Time (30%) e Individual (30%) serão pagos.
              </div>
            )}

            {teams.map((t, idx) => {
              const color       = TEAM_COLORS[idx % TEAM_COLORS.length];
              const teamResults = finalResults.filter((r) => r.teamId === t.id);
              const totalTeam   = teamResults.reduce((s, r) => s + (r.plr || 0), 0);
              if (teamResults.length === 0) return null;
              return (
                <div key={t.id} style={{ marginBottom: 28 }}>
                  <div style={{ ...styles.teamResultHeader, borderLeftColor: color }}>
                    <div style={{ ...styles.teamDot, background: color }} />
                    <span style={{ color, fontWeight: 700, fontSize: 15 }}>{t.nome}</span>
                    <span style={styles.teamResultScore}>Avaliação: {t.peerScore}/80 ({pct(t.peerScore / 80)})</span>
                    <span style={{ marginLeft: "auto", color, fontWeight: 700 }}>Total do time: {fmt(totalTeam)}</span>
                  </div>
                  <div style={styles.tableWrap}>
                    <table style={styles.table}>
                      <thead>
                        <tr>{["Colaborador","Salário","Nível","Peso Final","PLR Empresa","PLR Time","PLR Individual","PLR Total"].map((h) => <th key={h} style={styles.th}>{h}</th>)}</tr>
                      </thead>
                      <tbody>
                        {teamResults.map((r, i) => (
                          <tr key={r.id} style={{ background: i % 2 === 0 ? "rgba(255,255,255,0.03)" : "transparent" }}>
                            <td style={styles.tdName}>{r.nome}</td>
                            <td style={styles.td}>{fmt(r.salario)}</td>
                            <td style={styles.td}>{r.valid ? r.levelLabel : "—"}</td>
                            <td style={styles.tdCenter}>{r.valid ? r.pesoFinal.toFixed(0) : "—"}</td>
                            <td style={{ ...styles.tdCenter, color: empresaOk ? "#4ab88f" : "#e8734a" }}>{r.valid ? fmt(r.plrEmpresa) : "—"}</td>
                            <td style={{ ...styles.tdCenter, color: "#3a9bd5" }}>{r.valid ? fmt(r.plrTime) : "—"}</td>
                            <td style={{ ...styles.tdCenter, color: "#a06cd5" }}>{r.valid ? fmt(r.plrInd) : "—"}</td>
                            <td style={{ ...styles.tdPlr, color: (r.plr||0) > 0 ? color : "#888" }}>{r.valid ? fmt(r.plr) : "—"}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              );
            })}

            {finalResults.filter((r) => !getTeam(r.teamId)).length > 0 && (
              <div style={{ marginBottom: 28 }}>
                <div style={{ ...styles.teamResultHeader, borderLeftColor: "#e8734a" }}>
                  <span style={{ color: "#e8734a", fontWeight: 700 }}>⚠ Sem time atribuído</span>
                </div>
                <div style={styles.tableWrap}>
                  <table style={styles.table}>
                    <thead><tr>{["Colaborador","Salário","% Individual"].map((h) => <th key={h} style={styles.th}>{h}</th>)}</tr></thead>
                    <tbody>
                      {finalResults.filter((r) => !getTeam(r.teamId)).map((r) => (
                        <tr key={r.id}>
                          <td style={styles.tdName}>{r.nome}</td>
                          <td style={styles.td}>{fmt(r.salario)}</td>
                          <td style={styles.tdCenter}>{pct(r.pctIndividual / 100)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            <div style={styles.formulaBox}>
              <h3 style={styles.formulaTitle}>📐 Fórmula Aplicada — cada pool é calculado separadamente</h3>
              <p style={styles.formulaText}><strong style={{color:"#e8734a"}}>PLR Empresa (40%) = </strong>{empresaOk ? `(Peso Final ÷ Σ Pesos) × ${fmt(poolEmpresa)}` : "❌ Não distribuído — objetivo(s) não atingido(s)"}</p>
              <p style={styles.formulaText}><strong style={{color:"#3a9bd5"}}>PLR Time (30%) = </strong>(Peso Final × % Pares do Time) ÷ Σ(Pesos × % Pares) × {fmt(poolTime)}</p>
              <p style={styles.formulaText}><strong style={{color:"#a06cd5"}}>PLR Individual (30%) = </strong>(Peso Final × % Individual) ÷ Σ(Pesos × % Individual) × {fmt(poolIndividual)}</p>
              <p style={styles.formulaText}><strong>PLR Total = </strong>PLR Empresa + PLR Time + PLR Individual</p>
              <p style={styles.formulaText}><strong>Peso Final = </strong>Peso Base (nível salarial) × Multiplicador (tempo de casa)</p>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

function Label({ label, children }) {
  return (
    <div style={{ marginBottom: 8 }}>
      <div style={styles.label}>{label}</div>
      {children}
    </div>
  );
}

function NumInput({ value, onChange, min, max, step, prefix, suffix }) {
  return (
    <div style={styles.numWrap}>
      {prefix && <span style={styles.inputAddon}>{prefix}</span>}
      <input type="number" value={value} min={min} max={max} step={step} onChange={(e) => onChange(Number(e.target.value))} style={styles.numInput} />
      {suffix && <span style={styles.inputAddon}>{suffix}</span>}
    </div>
  );
}

function TeamStat({ label, value, color, highlight }) {
  return (
    <div style={{ ...styles.teamStatBox, ...(highlight ? { borderColor: color || "#4ab88f" } : {}) }}>
      <span style={styles.teamStatLabel}>{label}</span>
      <span style={{ ...styles.teamStatValue, ...(color ? { color } : {}) }}>{value}</span>
    </div>
  );
}

function SumCard({ label, value, highlight, status }) {
  return (
    <div style={{ ...styles.sumCard, ...(highlight ? { borderColor: "#3a9bd5", background: "rgba(58,155,213,0.08)" } : {}) }}>
      <span style={styles.sumLabel}>{label}</span>
      <span style={{ ...styles.sumValue, ...(highlight ? { color: "#3a9bd5" } : {}), ...(status === true ? { color: "#4ab88f" } : {}), ...(status === false ? { color: "#e8734a" } : {}) }}>{value}</span>
    </div>
  );
}

const styles = {
  root: { fontFamily: "'Segoe UI', 'Helvetica Neue', Arial, sans-serif", background: "#0a1929", minHeight: "100vh", color: "#e0e8f0", fontSize: 14 },
  header: { background: "linear-gradient(135deg, #0d2e4a 0%, #123352 100%)", padding: "20px 28px", display: "flex", alignItems: "center", gap: 20, borderBottom: "1px solid rgba(58,155,213,0.3)", flexWrap: "wrap" },
  logo: { background: "white", borderRadius: 12, padding: "6px 12px", fontWeight: 900, fontSize: 22, lineHeight: 1, flexShrink: 0 },
  logoP: { color: "#0d2e4a" },
  logoWay: { color: "#e8734a", fontSize: 16 },
  title: { margin: 0, fontSize: 22, fontWeight: 700, color: "#fff" },
  subtitle: { margin: "2px 0 0", fontSize: 12, color: "#89b4d4" },
  headerRight: { marginLeft: "auto", display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" },
  totalBadge: { background: "rgba(58,155,213,0.15)", border: "1px solid rgba(58,155,213,0.4)", borderRadius: 10, padding: "8px 16px", textAlign: "right" },
  totalLabel: { display: "block", fontSize: 11, color: "#89b4d4", textTransform: "uppercase", letterSpacing: 1 },
  totalValue: { fontSize: 20, fontWeight: 700, color: "#3a9bd5" },
  exportBtn: { background: "linear-gradient(135deg, #4ab88f, #3a9bd5)", border: "none", borderRadius: 10, color: "#fff", padding: "10px 20px", cursor: "pointer", fontWeight: 700, fontSize: 13, fontFamily: "inherit", whiteSpace: "nowrap", boxShadow: "0 2px 12px rgba(74,184,143,0.3)" },
  tabBar: { display: "flex", background: "#0d2038", borderBottom: "1px solid rgba(255,255,255,0.07)", padding: "0 16px", gap: 4, overflowX: "auto" },
  tab: { background: "none", border: "none", borderBottom: "3px solid transparent", color: "#89b4d4", padding: "12px 18px", cursor: "pointer", fontFamily: "inherit", fontSize: 13, fontWeight: 500, whiteSpace: "nowrap", transition: "all 0.2s" },
  tabActive: { color: "#fff", borderBottomColor: "#3a9bd5" },
  main: { padding: "24px 20px", maxWidth: 1000, margin: "0 auto" },
  sectionTitle: { fontSize: 18, fontWeight: 700, color: "#fff", margin: "0 0 16px", borderBottom: "1px solid rgba(255,255,255,0.08)", paddingBottom: 8 },
  hint: { color: "#89b4d4", fontSize: 13, marginBottom: 20, lineHeight: 1.5 },
  grid2: { display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16, marginBottom: 24 },
  grid3: { display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 16 },
  poolCards: { display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 12, marginBottom: 32 },
  poolCard: { background: "rgba(255,255,255,0.04)", borderTop: "3px solid #ccc", borderRadius: 10, padding: "16px", display: "flex", flexDirection: "column", gap: 4 },
  poolPct: { fontSize: 26, fontWeight: 800 },
  poolVal: { fontSize: 18, fontWeight: 700, color: "#fff" },
  poolLabel: { fontSize: 12, color: "#89b4d4" },
  label: { fontSize: 12, color: "#89b4d4", marginBottom: 6, fontWeight: 500, textTransform: "uppercase", letterSpacing: 0.5 },
  slider: { width: "100%", accentColor: "#3a9bd5", cursor: "pointer" },
  sliderLabels: { display: "flex", justifyContent: "space-between", fontSize: 11, color: "#596d82", marginTop: 2 },
  numWrap: { display: "flex", alignItems: "center", background: "#0d2038", border: "1px solid rgba(58,155,213,0.3)", borderRadius: 8, overflow: "hidden" },
  inputAddon: { padding: "8px 10px", background: "rgba(58,155,213,0.1)", color: "#89b4d4", fontSize: 13 },
  numInput: { background: "none", border: "none", color: "#fff", padding: "8px 10px", fontSize: 14, flex: 1, width: 0, outline: "none", fontFamily: "inherit" },
  badge: { fontSize: 11, color: "#3a9bd5", marginTop: 4, background: "rgba(58,155,213,0.1)", borderRadius: 4, padding: "2px 6px", display: "inline-block", border: "1px solid transparent" },
  objCard: { border: "1px solid", borderRadius: 10, padding: "14px 16px", marginBottom: 10, background: "rgba(255,255,255,0.02)" },
  objRow: { display: "flex", alignItems: "flex-start", gap: 14 },
  objTitle: { fontWeight: 600, color: "#fff", marginBottom: 2, fontSize: 14 },
  objMeta: { fontSize: 12, color: "#89b4d4" },
  toggle: { border: "none", borderRadius: 6, padding: "7px 14px", cursor: "pointer", fontWeight: 700, fontSize: 12, color: "#fff", minWidth: 120, transition: "background 0.2s", flexShrink: 0, fontFamily: "inherit" },
  gateResult: { border: "1px solid", borderRadius: 10, padding: "14px 18px", marginTop: 16, fontWeight: 600, fontSize: 13 },
  colabsHeader: { display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 16 },
  addBtn: { background: "#3a9bd5", border: "none", borderRadius: 8, color: "#fff", padding: "8px 16px", cursor: "pointer", fontWeight: 600, fontSize: 13, fontFamily: "inherit", flexShrink: 0 },
  emptyState: { background: "rgba(255,255,255,0.03)", border: "1px dashed rgba(255,255,255,0.15)", borderRadius: 10, padding: "32px", textAlign: "center", color: "#596d82", fontSize: 14 },
  teamCard: { background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.08)", borderLeft: "4px solid", borderRadius: 10, padding: 16, marginBottom: 14 },
  teamCardHeader: { display: "flex", alignItems: "center", gap: 10, marginBottom: 14 },
  teamDot: { width: 10, height: 10, borderRadius: "50%", flexShrink: 0 },
  teamBody: { display: "flex", gap: 16, alignItems: "flex-start", flexWrap: "wrap" },
  teamStats: { display: "flex", flexDirection: "column", gap: 8, minWidth: 160 },
  teamStatBox: { background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.08)", borderRadius: 8, padding: "8px 12px" },
  teamStatLabel: { display: "block", fontSize: 11, color: "#89b4d4", marginBottom: 2 },
  teamStatValue: { fontSize: 15, fontWeight: 700, color: "#fff" },
  memberChips: { display: "flex", flexWrap: "wrap", gap: 6, marginTop: 12, borderTop: "1px solid rgba(255,255,255,0.06)", paddingTop: 10 },
  memberChip: { border: "1px solid", borderRadius: 99, padding: "2px 10px", fontSize: 11, fontWeight: 500, background: "transparent" },
  peerMeter: { margin: "8px 0 0" },
  peerBar: { background: "rgba(255,255,255,0.08)", borderRadius: 99, height: 6, overflow: "hidden" },
  peerFill: { height: "100%", borderRadius: 99, transition: "width 0.3s" },
  scaleCard: { background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.08)", borderRadius: 12, padding: 16, marginTop: 20 },
  scaleTitle: { margin: "0 0 12px", fontSize: 13, color: "#89b4d4", textTransform: "uppercase", letterSpacing: 0.5 },
  scaleRow: { display: "flex", alignItems: "center", gap: 10, marginBottom: 6 },
  scaleNum: { width: 24, height: 24, borderRadius: 6, display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 700, fontSize: 13, color: "#fff", flexShrink: 0, textAlign: "center", lineHeight: "24px" },
  scaleLabel: { fontSize: 13, color: "#c0d0e0" },
  collabCard: { background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.08)", borderRadius: 12, padding: 16, marginBottom: 12 },
  collabCardHeader: { display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 },
  nameInput: { background: "rgba(58,155,213,0.1)", border: "1px solid rgba(58,155,213,0.3)", borderRadius: 6, color: "#fff", padding: "6px 10px", fontSize: 14, fontWeight: 600, fontFamily: "inherit", outline: "none", flex: 1 },
  removeBtn: { background: "rgba(232,115,74,0.15)", border: "1px solid rgba(232,115,74,0.3)", borderRadius: 6, color: "#e8734a", padding: "6px 10px", cursor: "pointer", marginLeft: 8, fontFamily: "inherit" },
  teamPills: { display: "flex", flexWrap: "wrap", gap: 6, marginBottom: 8 },
  teamPill: { border: "1px solid", borderRadius: 99, padding: "4px 12px", cursor: "pointer", fontSize: 12, fontWeight: 600, fontFamily: "inherit", transition: "all 0.15s" },
  collabFoot: { marginTop: 12, fontSize: 12, color: "#89b4d4", display: "flex", gap: 16, borderTop: "1px solid rgba(255,255,255,0.06)", paddingTop: 10 },
  summaryGrid: { display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 10, marginBottom: 24 },
  sumCard: { background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.08)", borderRadius: 10, padding: "12px 14px" },
  sumLabel: { display: "block", fontSize: 11, color: "#89b4d4", marginBottom: 4, textTransform: "uppercase", letterSpacing: 0.5 },
  sumValue: { fontSize: 16, fontWeight: 700, color: "#fff" },
  teamResultHeader: { display: "flex", alignItems: "center", gap: 10, borderLeft: "4px solid", paddingLeft: 10, marginBottom: 8, flexWrap: "wrap" },
  teamResultScore: { fontSize: 12, color: "#89b4d4", marginLeft: 4 },
  tableWrap: { overflowX: "auto", borderRadius: 10, border: "1px solid rgba(255,255,255,0.08)", marginBottom: 4 },
  table: { width: "100%", borderCollapse: "collapse", fontSize: 13 },
  th: { background: "#0d2e4a", color: "#89b4d4", padding: "10px 12px", textAlign: "left", fontWeight: 600, fontSize: 11, textTransform: "uppercase", letterSpacing: 0.5, whiteSpace: "nowrap" },
  td: { padding: "9px 12px", color: "#c0d0e0", borderBottom: "1px solid rgba(255,255,255,0.05)", whiteSpace: "nowrap" },
  tdName: { padding: "9px 12px", color: "#fff", fontWeight: 600, borderBottom: "1px solid rgba(255,255,255,0.05)", whiteSpace: "nowrap" },
  tdCenter: { padding: "9px 12px", color: "#c0d0e0", borderBottom: "1px solid rgba(255,255,255,0.05)", textAlign: "center", whiteSpace: "nowrap" },
  tdPlr: { padding: "9px 12px", fontWeight: 700, fontSize: 14, borderBottom: "1px solid rgba(255,255,255,0.05)", whiteSpace: "nowrap" },
  formulaBox: { marginTop: 20, background: "rgba(58,155,213,0.06)", border: "1px solid rgba(58,155,213,0.2)", borderRadius: 10, padding: 16 },
  formulaTitle: { margin: "0 0 10px", fontSize: 14, color: "#3a9bd5" },
  formulaText: { fontSize: 13, color: "#c0d0e0", margin: "0 0 6px", lineHeight: 1.6 },
};
