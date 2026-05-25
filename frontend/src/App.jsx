// src/App.jsx
import { useState, useMemo, useEffect } from "react";
import { api } from "./api"; // Importamos las conexiones a la BD
 
// Formateadores de citas bibliográficas
const formatAPA = (r) => {
  const a = r.autor || "Autor desconocido";
  const y = r.year || "s.f.";
  const t = r.titulo || "";
  const ed = r.editorial || "";
  const url = r.url ? ` ${r.url}` : "";
  if (r.tipo === "web") return `${a}. (${y}). ${t}. ${ed}${url}`;
  return `${a}. (${y}). *${t}*. ${ed}.`;
};
 
const formatIEEE = (r) => {
  const a = r.autor || "—";
  const t = r.titulo || "";
  const ed = r.editorial || "";
  const y = r.year || "s.f.";
  const url = r.url ? `, [Online]. Available: ${r.url}` : "";
  return `${a}, "${t}," ${ed}, ${y}${url}.`;
};
 
const formatACM = (r) => {
  const a = r.autor || "—";
  const y = r.year || "s.f.";
  const t = r.titulo || "";
  const ed = r.editorial || "";
  return `${a}. ${y}. ${t}. ${ed}.`;
};
 
const formatChicago = (r) => {
  const a = r.autor || "—";
  const t = r.titulo || "";
  const p = r.pais || "";
  const ed = r.editorial || "";
  const y = r.year || "s.f.";
  return `${a}. *${t}*. ${p}: ${ed}, ${y}.`;
};
 
const formatHarvard = (r) => {
  const a = r.autor || "—";
  const y = r.year || "s.f.";
  const t = r.titulo || "";
  const ed = r.editorial || "";
  return `${a} (${y}) *${t}*. ${ed}.`;
};
 
const formatMLA = (r) => {
  const a = r.autor || "—";
  const t = r.titulo || "";
  const ed = r.editorial || "";
  const y = r.year || "s.f.";
  return `${a}. *${t}*. ${ed}, ${y}.`;
};
 
const citeFns = { APA7: formatAPA, IEEE: formatIEEE, ACM: formatACM, Chicago: formatChicago, Harvard: formatHarvard, MLA: formatMLA };
 
const semLabel = s => ({ "1":"1°","2":"2°","3":"3°","4":"4°","5":"5°","6":"6°","7":"7°","8":"8°","9":"9°","OPT":"Optativa","EXTRA":"Adicional" }[s] || s);
 
const groupLabel = s => {
  const n = parseInt(s);
  if (n >= 1 && n <= 3) return "2808 (1°–3°)";
  if (n === 4 || n === 5) return "2859 (4°–5°)";
  if (n >= 6 && n <= 9) return "2809 (6°–9°)";
  return "Todos";
};
 
// FIX 2: Función de normalización de campos de la BD
const normalizeRef = (r) => ({
  ...r,
  area: r.area || r.area_conocimiento || "",
  materia: r.materia || r.asignatura || "",
});
 
const EMPTY_REF = { 
  titulo: "", autor: "", year: "", area: "", materia: "", 
  editorial: "", url: "", pais: "", tema: "", doi: "", 
  tipo: "libro", semestre: "1" 
};
 
export default function App() {
  const [user, setUser] = useState(null);
  const [view, setView] = useState("login");
  const [refs, setRefs] = useState([]); 
  const [loading, setLoading] = useState(false);
  
  // Filtros y paginación
  const [search, setSearch] = useState("");
  const [filterSem, setFilterSem] = useState("all");
  const [filterArea, setFilterArea] = useState("all");
  const [filterMateria, setFilterMateria] = useState("all");
  const [filterTipo, setFilterTipo] = useState("all");
  const [sortBy, setSortBy] = useState("titulo");
  const [page, setPage] = useState(1);
  const PAGE_SIZE = 15;
  
  const [selectedRef, setSelectedRef] = useState(null);
  const [citeFormat, setCiteFormat] = useState("APA7");
  const [editRef, setEditRef] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [toast, setToast] = useState(null);
  const [loginForm, setLoginForm] = useState({ correo: "", password: "", tipo: "alumno" });
  const [loginError, setLoginError] = useState("");
  const [newRef, setNewRef] = useState({ ...EMPTY_REF });
 
  // FIX 3: useEffect solo depende de `user` para evitar recargas innecesarias
  useEffect(() => {
    if (!user) return;
    setLoading(true);
    api.getRefs()
      .then(data => setRefs(data.map(normalizeRef))) // FIX 2: normalizar campos al recibirlos
      .catch(err => showToast(err.message, "error"))
      .finally(() => setLoading(false));
  }, [user]);
 
  const showToast = (msg, type = "success") => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3000);
  };
 
  const handleLoginFieldChange = (field, value) => {
    setLoginForm(prev => ({ ...prev, [field]: value }));
  };
 
  const handleLogin = async () => {
    const { correo, password, tipo } = loginForm;
    if (!correo || !password) {
      setLoginError("Por favor, llena todos los campos.");
      return;
    }
    try {
      setLoginError("");
      const tipoParaBD = tipo === "admin" ? "administrador" : tipo;
      const userData = await api.login(correo, password, tipoParaBD);
      
      if (userData && userData.tipo === "administrador") {
        userData.tipo = "admin";
      }
 
      setUser(userData);
      setView("dashboard");
    } catch (err) {
      setLoginError(err.message);
    }
  };
 
  // FIX 2: Ya no se necesita el doble `||` aquí, los datos están normalizados
  const areas = useMemo(() => [...new Set(refs.map(r => r.area).filter(Boolean))].sort(), [refs]);
  const materias = useMemo(() => {
    const base = filterArea === "all" ? refs : refs.filter(r => r.area === filterArea);
    return [...new Set(base.map(r => r.materia).filter(Boolean))].sort();
  }, [refs, filterArea]);
 
  const filtered = useMemo(() => {
    let d = refs;
    if (search) { 
      const q = search.toLowerCase(); 
      d = d.filter(r => 
        r.titulo?.toLowerCase().includes(q) || 
        r.autor?.toLowerCase().includes(q) || 
        r.editorial?.toLowerCase().includes(q) || 
        r.materia?.toLowerCase().includes(q)
      ); 
    }
    if (filterSem !== "all") d = d.filter(r => r.semestre === filterSem);
    if (filterArea !== "all") d = d.filter(r => r.area === filterArea);
    if (filterMateria !== "all") d = d.filter(r => r.materia === filterMateria);
    if (filterTipo !== "all") d = d.filter(r => r.tipo === filterTipo);
    
    d = [...d].sort((a, b) => {
      const valA = String(a[sortBy] || "").toLowerCase();
      const valB = String(b[sortBy] || "").toLowerCase();
      return valA.localeCompare(valB);
    });
    return d;
  }, [refs, search, filterSem, filterArea, filterMateria, filterTipo, sortBy]);
 
  const totalPages = Math.ceil(filtered.length / PAGE_SIZE);
  const pageData = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
 
  const handleSaveRef = async () => {
    if (!newRef.titulo.trim()) { showToast("El título es requerido", "error"); return; }
    
    try {
      if (editRef) {
        await api.updateRef(editRef.id, newRef);
        setRefs(prev => prev.map(r => r.id === editRef.id ? normalizeRef({ ...r, ...newRef }) : r));
        showToast("Referencia actualizada correctamente");
      } else {
        const response = await api.createRef(newRef);
        setRefs(prev => [...prev, normalizeRef({ ...newRef, id: response.id })]);
        showToast("Referencia guardada en la Base de Datos");
      }
      
      setShowForm(false); 
      setEditRef(null);
      setNewRef({ ...EMPTY_REF });
    } catch (err) {
      showToast("Error de sincronización con BD", "error");
    }
  };
 
  const handleDelete = async (id) => {
    if (!confirm("¿Eliminar de forma permanente esta referencia de la Base de Datos?")) return;
    try {
      await api.deleteRef(id);
      setRefs(prev => prev.filter(r => r.id !== id));
      showToast("Referencia eliminada de la Base de Datos");
    } catch (err) {
      showToast("No se pudo eliminar la referencia", "error");
    }
  };
 
  // FIX: canEdit memoizado
  const canEdit = useMemo(() => user?.tipo === "admin" || user?.tipo === "profesor", [user]);
  const semestres = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "OPT", "EXTRA"];
 
  const stats = useMemo(() => ({
    total: refs.length,
    libros: refs.filter(r => r.tipo === "libro").length,
    web: refs.filter(r => r.tipo === "web" || r.tipo === "pagina web").length,
    areas: areas.length,
    materias: materias.length,
  }), [refs, areas, materias]);
 
  if (view === "login") return (
    <div style={{minHeight:"100vh",display:"flex",alignItems:"center",justifyContent:"center",background:"var(--color-background-tertiary)"}}>
      <div style={{background:"var(--color-background-primary)",border:"0.5px solid var(--color-border-tertiary)",borderRadius:"var(--border-radius-lg)",padding:"2.5rem",width:"100%",maxWidth:420}}>
        <div style={{marginBottom:"2rem",textAlign:"center"}}>
          <div style={{width:56,height:56,borderRadius:"50%",background:"var(--color-background-info)",display:"flex",alignItems:"center",justifyContent:"center",margin:"0 auto 1rem",fontSize:24,color:"var(--color-text-info)"}}>
            <i className="ti ti-book-2" aria-hidden="true"></i>
          </div>
          <h1 style={{fontSize:22,fontWeight:500,margin:"0 0 4px"}}>Referencias</h1>
          <p style={{fontSize:13,color:"var(--color-text-secondary)",margin:0}}>FES Aragón — UNAM · Ingenieria en computacion</p>
        </div>
        <div style={{marginBottom:16}}>
          <label style={{fontSize:13,color:"var(--color-text-secondary)",display:"block",marginBottom:6}}>Tipo de usuario</label>
          <select value={loginForm.tipo} onChange={e => handleLoginFieldChange("tipo", e.target.value)} style={{width:"100%"}}>
            <option value="alumno">Alumno</option>
            <option value="profesor">Profesor</option>
            <option value="admin">Administrador</option>
          </select>
        </div>
        <div style={{marginBottom:16}}>
          <label style={{fontSize:13,color:"var(--color-text-secondary)",display:"block",marginBottom:6}}>Correo institucional</label>
          <input type="email" placeholder="usuario@aragon.unam.mx" value={loginForm.correo} onChange={e => handleLoginFieldChange("correo", e.target.value)} style={{width:"100%"}} onKeyDown={e => e.key==="Enter" && handleLogin()} />
        </div>
        <div style={{marginBottom:20}}>
          <label style={{fontSize:13,color:"var(--color-text-secondary)",display:"block",marginBottom:6}}>Contraseña</label>
          <input type="password" placeholder="••••••••" value={loginForm.password} onChange={e => handleLoginFieldChange("password", e.target.value)} style={{width:"100%"}} onKeyDown={e => e.key==="Enter" && handleLogin()} />
        </div>
        {loginError && <p style={{fontSize:13,color:"var(--color-text-danger)",marginBottom:12,padding:"8px 12px",background:"var(--color-background-danger)",borderRadius:"var(--border-radius-md)"}}>{loginError}</p>}
        <button onClick={handleLogin} style={{width:"100%",padding:"10px",background:"var(--color-background-info)",color:"var(--color-text-info)",fontWeight:500,border:"0.5px solid var(--color-border-info)",borderRadius:"var(--border-radius-md)"}}>Iniciar sesión</button>
      </div>
    </div>
  );
 
  return (
    <div style={{minHeight:"100vh",background:"var(--color-background-tertiary)"}}>
      {toast && <div style={{position:"fixed",top:16,right:16,zIndex:9999,padding:"10px 18px",borderRadius:"var(--border-radius-md)",background:toast.type==="error"?"var(--color-background-danger)":"var(--color-background-success)",color:toast.type==="error"?"var(--color-text-danger)":"var(--color-text-success)",border:`0.5px solid ${toast.type==="error"?"var(--color-border-danger)":"var(--color-border-success)"}`,fontSize:14,fontWeight:500}}>{toast.msg}</div>}
 
      {/* Header */}
      <div style={{background:"var(--color-background-primary)",borderBottom:"0.5px solid var(--color-border-tertiary)",padding:"0 1.5rem",display:"flex",alignItems:"center",gap:16,height:56}}>
        <i className="ti ti-book-2" style={{fontSize:20,color:"var(--color-text-secondary)"}} aria-hidden="true"></i>
        <span style={{fontWeight:500,fontSize:15}}>BibliotecaFI</span>
        <span style={{fontSize:13,color:"var(--color-text-tertiary)"}}>FES Aragón · UNAM</span>
        <div style={{flex:1}}></div>
        <div style={{display:"flex",alignItems:"center",gap:8}}>
          <div style={{width:28,height:28,borderRadius:"50%",background:"var(--color-background-secondary)",display:"flex",alignItems:"center",justifyContent:"center",fontSize:12,fontWeight:500}}>{user?.nombre?.[0]}</div>
          <span style={{fontSize:13,color:"var(--color-text-secondary)"}}>{user?.nombre?.split(" ")[0]}</span>
          <span style={{fontSize:11,padding:"2px 8px",borderRadius:"var(--border-radius-md)",background:"var(--color-background-secondary)",color:"var(--color-text-secondary)",border:"0.5px solid var(--color-border-tertiary)"}}>{user?.tipo}</span>
          <button onClick={() => { setUser(null); setView("login"); setRefs([]); }} style={{fontSize:12,padding:"4px 10px"}}>Salir</button>
        </div>
      </div>
 
      <div style={{maxWidth:1200,margin:"0 auto",padding:"1.5rem"}}>
        {loading && <div style={{textAlign:"center", padding:"1rem", color:"var(--color-text-info)"}}>Sincronizando con la Base de Datos de la FES...</div>}
        
        {/* Stats */}
        <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(140px,1fr))",gap:12,marginBottom:"1.5rem"}}>
          {[
            ["ti-books", stats.total, "Referencias", "info"],
            ["ti-book", stats.libros, "Libros", "teal"],
            ["ti-world", stats.web, "Páginas web", "amber"],
            ["ti-category", stats.areas, "Áreas", "purple"],
            ["ti-school", stats.materias, "Materias", "coral"]
          ].map(([ic, val, lbl, col]) => (
            <div key={lbl} style={{background:"var(--color-background-secondary)",borderRadius:"var(--border-radius-md)",padding:"1rem",textAlign:"center"}}>
              <i className={`ti ${ic}`} style={{fontSize:20,color:`var(--color-text-${col})`}} aria-hidden="true"></i>
              <div style={{fontSize:22,fontWeight:500,margin:"4px 0"}}>{val}</div>
              <div style={{fontSize:12,color:"var(--color-text-secondary)"}}>{lbl}</div>
            </div>
          ))}
        </div>
 
        {/* Filters */}
        <div style={{background:"var(--color-background-primary)",border:"0.5px solid var(--color-border-tertiary)",borderRadius:"var(--border-radius-lg)",padding:"1rem 1.25rem",marginBottom:"1rem"}}>
          <div style={{display:"flex",gap:10,flexWrap:"wrap",alignItems:"center"}}>
            <div style={{flex:"1 1 220px",position:"relative"}}>
              <i className="ti ti-search" style={{position:"absolute",left:10,top:"50%",transform:"translateY(-50%)",fontSize:16,color:"var(--color-text-tertiary)"}} aria-hidden="true"></i>
              <input placeholder="Buscar por título, autor, editorial..." value={search} onChange={e => { setSearch(e.target.value); setPage(1); }} style={{paddingLeft:34,width:"100%"}} />
            </div>
            <select value={filterSem} onChange={e => { setFilterSem(e.target.value); setPage(1); }} style={{minWidth:120}}>
              <option value="all">Todos los semestres</option>
              {semestres.map(s => <option key={s} value={s}>{semLabel(s)} — {groupLabel(s)}</option>)}
            </select>
            <select value={filterArea} onChange={e => { setFilterArea(e.target.value); setFilterMateria("all"); setPage(1); }} style={{minWidth:160}}>
              <option value="all">Todas las áreas</option>
              {areas.map(a => <option key={a} value={a}>{a}</option>)}
            </select>
            <select value={filterMateria} onChange={e => { setFilterMateria(e.target.value); setPage(1); }} style={{minWidth:180}}>
              <option value="all">Todas las materias</option>
              {materias.map(m => <option key={m} value={m}>{m}</option>)}
            </select>
            <select value={filterTipo} onChange={e => { setFilterTipo(e.target.value); setPage(1); }} style={{minWidth:110}}>
              <option value="all">Todos los tipos</option>
              <option value="libro">Libro</option>
              <option value="web">Web</option>
              <option value="articulo">Artículo</option>
            </select>
            <select value={sortBy} onChange={e => setSortBy(e.target.value)} style={{minWidth:120}}>
              <option value="titulo">Ordenar: Título</option>
              <option value="autor">Ordenar: Autor</option>
              <option value="year">Ordenar: Año</option>
              <option value="area">Ordenar: Área</option>
            </select>
            {canEdit && <button onClick={() => { setEditRef(null); setNewRef({ ...EMPTY_REF }); setShowForm(true); }} style={{display:"flex",alignItems:"center",gap:6,background:"var(--color-background-info)",color:"var(--color-text-info)",border:"0.5px solid var(--color-border-info)",fontWeight:500,padding:"6px 14px",whiteSpace:"nowrap"}}>
              <i className="ti ti-plus" aria-hidden="true"></i> Agregar
            </button>}
          </div>
          <p style={{fontSize:12,color:"var(--color-text-tertiary)",margin:"8px 0 0"}}>{filtered.length} referencia{filtered.length !== 1 ? "s" : ""} encontrada{filtered.length !== 1 ? "s" : ""}</p>
        </div>
 
        {/* Table wrapper */}
        <div style={{background:"var(--color-background-primary)",border:"0.5px solid var(--color-border-tertiary)",borderRadius:"var(--border-radius-lg)",overflow:"hidden",marginBottom:"1rem"}}>
          <div style={{overflowX:"auto", WebkitOverflowScrolling:"touch"}}>
            <table style={{width:"100%",minWidth:"850px",tableLayout:"fixed",borderCollapse:"collapse",fontSize:13}}>
              <thead>
                <tr style={{background:"var(--color-background-secondary)",borderBottom:"0.5px solid var(--color-border-tertiary)"}}>
                  {[["Título","40%"],["Autor","18%"],["Área / Materia","17%"],["Sem","6%"],["Año","6%"],["Tipo","6%"],["","7%"]].map(([h,w]) => (
                    <th key={h} style={{padding:"10px 14px",textAlign:"left",fontWeight:500,fontSize:12,color:"var(--color-text-secondary)",width:w}}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {pageData.map((r, i) => (
                  <tr key={r.id} style={{borderBottom:"0.5px solid var(--color-border-tertiary)",background:i%2===0?"transparent":"var(--color-background-tertiary)"}}>
                    <td style={{padding:"10px 14px",overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>
                      <span style={{cursor:"pointer",color:"var(--color-text-info)"}} onClick={() => { setSelectedRef(r); }} title={r.titulo}>{r.titulo}</span>
                    </td>
                    <td style={{padding:"10px 14px",overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap",color:"var(--color-text-secondary)"}}>{r.autor || "—"}</td>
                    <td style={{padding:"10px 14px",overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>
                      {/* FIX 2: ahora solo r.area y r.materia */}
                      <span style={{fontSize:11,color:"var(--color-text-purple)",background:"var(--color-background-secondary)",padding:"2px 7px",borderRadius:"var(--border-radius-md)",marginRight:4}}>{r.area || "N/A"}</span>
                      <span style={{fontSize:11,color:"var(--color-text-secondary)"}}>{r.materia || ""}</span>
                    </td>
                    <td style={{padding:"10px 14px",textAlign:"center"}}>
                      <span style={{fontSize:11,fontWeight:500,color:"var(--color-text-teal)",background:"var(--color-background-secondary)",padding:"2px 8px",borderRadius:"var(--border-radius-md)"}}>{semLabel(r.semestre)}</span>
                    </td>
                    <td style={{padding:"10px 14px",color:"var(--color-text-secondary)",textAlign:"center"}}>{r.year}</td>
                    <td style={{padding:"10px 14px",textAlign:"center"}}>
                      <span style={{fontSize:11,padding:"2px 8px",borderRadius:"var(--border-radius-md)",background:r.tipo==="web"?"var(--color-background-amber)":"var(--color-background-secondary)",color:r.tipo==="web"?"var(--color-text-amber)":"var(--color-text-secondary)"}}>{r.tipo}</span>
                    </td>
                    <td style={{padding:"10px 14px"}}>
                      <div style={{display:"flex",gap:6,justifyContent:"center"}}>
                        {/* FIX 4: aria-label en botones de icono */}
                        <button onClick={() => setSelectedRef(r)} style={{padding:"3px 8px",fontSize:11}} title="Ver" aria-label="Ver referencia"><i className="ti ti-eye" style={{fontSize:14}} aria-hidden="true"></i></button>
                        {canEdit && <>
                          <button onClick={() => { setEditRef(r); setNewRef({...r}); setShowForm(true); }} style={{padding:"3px 8px",fontSize:11}} title="Editar" aria-label="Editar referencia"><i className="ti ti-edit" style={{fontSize:14}} aria-hidden="true"></i></button>
                          <button onClick={() => handleDelete(r.id)} style={{padding:"3px 8px",fontSize:11,color:"var(--color-text-danger)",borderColor:"var(--color-border-danger)"}} title="Eliminar" aria-label="Eliminar referencia"><i className="ti ti-trash" style={{fontSize:14}} aria-hidden="true"></i></button>
                        </>}
                      </div>
                    </td>
                  </tr>
                ))}
                {pageData.length === 0 && !loading && <tr><td colSpan={7} style={{padding:"2rem",textAlign:"center",color:"var(--color-text-tertiary)"}}>No se encontraron referencias</td></tr>}
              </tbody>
            </table>
          </div>
        </div>
 
        {/* Pagination */}
        {totalPages > 1 && <div style={{display:"flex",justifyContent:"center",alignItems:"center",gap:8,marginBottom:"1.5rem"}}>
          {/* FIX 1: botón anterior usa p-1, botón siguiente usa p+1 */}
          <button disabled={page===1} onClick={() => setPage(p => p-1)} aria-label="Página anterior"><i className="ti ti-chevron-left" aria-hidden="true"></i></button>
          {Array.from({length:Math.min(7,totalPages)},(_, i) => {
            let p; if (totalPages<=7) p=i+1; else if (page<=4) p=i+1; else if (page>=totalPages-3) p=totalPages-6+i; else p=page-3+i;
            return <button key={p} onClick={()=>setPage(p)} style={{padding:"4px 10px",background:page===p?"var(--color-background-info)":"transparent",color:page===p?"var(--color-text-info)":"var(--color-text-primary)",borderColor:page===p?"var(--color-border-info)":"var(--color-border-tertiary)"}}>{p}</button>;
          })}
          <button disabled={page===totalPages} onClick={() => setPage(p => p+1)} aria-label="Página siguiente"><i className="ti ti-chevron-right" aria-hidden="true"></i></button>
          <span style={{fontSize:12,color:"var(--color-text-tertiary)"}}>Página {page} de {totalPages}</span>
        </div>}
      </div>
 
      {/* Detail Modal */}
      {selectedRef && (
        <div style={{position:"fixed",inset:0,background:"rgba(0,0,0,0.4)",display:"flex",alignItems:"center",justifyContent:"center",zIndex:1000,padding:"1rem"}} onClick={e => e.target===e.currentTarget && setSelectedRef(null)}>
          <div style={{background:"var(--color-background-primary)",border:"0.5px solid var(--color-border-tertiary)",borderRadius:"var(--border-radius-lg)",padding:"1.5rem",width:"100%",maxWidth:600,maxHeight:"85vh",overflowY:"auto"}}>
            <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start",marginBottom:"1rem"}}>
              <div style={{flex:1,paddingRight:"1rem"}}>
                <h2 style={{fontSize:17,fontWeight:500,margin:"0 0 6px"}}>{selectedRef.titulo}</h2>
                <p style={{fontSize:13,color:"var(--color-text-secondary)",margin:0}}>{selectedRef.autor}</p>
              </div>
              <button onClick={() => setSelectedRef(null)} aria-label="Cerrar"><i className="ti ti-x" aria-hidden="true"></i></button>
            </div>
            <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:10,marginBottom:"1rem"}}>
              {/* FIX 2: solo r.area y r.materia */}
              {[["Año",selectedRef.year],["Editorial",selectedRef.editorial],["País",selectedRef.pais],["Área",selectedRef.area],["Materia",selectedRef.materia],["Semestre",semLabel(selectedRef.semestre)+" · "+groupLabel(selectedRef.semestre)],["Tipo",selectedRef.tipo],["Temas",selectedRef.tema]].filter(([,v])=>v).map(([k,v]) => (
                <div key={k} style={{background:"var(--color-background-secondary)",borderRadius:"var(--border-radius-md)",padding:"8px 12px"}}>
                  <div style={{fontSize:11,color:"var(--color-text-tertiary)",marginBottom:2}}>{k}</div>
                  <div style={{fontSize:13,fontWeight:500}}>{v}</div>
                </div>
              ))}
            </div>
            {selectedRef.url && (
              <div style={{marginBottom:"1rem"}}>
                <a href={selectedRef.url} target="_blank" rel="noopener noreferrer" style={{fontSize:13,color:"var(--color-text-info)",wordBreak:"break-all"}}>
                  <i className="ti ti-external-link" style={{marginRight:4}} aria-hidden="true"></i>{selectedRef.url}
                </a>
              </div>
            )}
            {selectedRef.doi && <div style={{marginBottom:"1rem",fontSize:13,color:"var(--color-text-secondary)"}}>DOI: {selectedRef.doi}</div>}
 
            {/* Citation section */}
            <div style={{borderTop:"0.5px solid var(--color-border-tertiary)",paddingTop:"1rem"}}>
              <div style={{display:"flex",alignItems:"center",gap:8,marginBottom:"0.75rem",flexWrap:"wrap"}}>
                <span style={{fontSize:13,fontWeight:500}}>Cita bibliográfica:</span>
                {Object.keys(citeFns).map(f => (
                  <button key={f} onClick={() => setCiteFormat(f)} style={{padding:"3px 10px",fontSize:12,background:citeFormat===f?"var(--color-background-info)":"transparent",color:citeFormat===f?"var(--color-text-info)":"var(--color-text-secondary)",borderColor:citeFormat===f?"var(--color-border-info)":"var(--color-border-tertiary)"}}>{f}</button>
                ))}
              </div>
              <div style={{background:"var(--color-background-secondary)",borderRadius:"var(--border-radius-md)",padding:"12px",fontSize:13,lineHeight:1.6,marginBottom:8}}>
                {citeFns[citeFormat](selectedRef)}
              </div>
              {/* FIX 5: .catch() en clipboard */}
              <button onClick={() => {
                navigator.clipboard?.writeText(citeFns[citeFormat](selectedRef))
                  .then(() => showToast("Cita copiada al portapapeles"))
                  .catch(() => showToast("No se pudo copiar al portapapeles", "error"));
              }} style={{fontSize:12,display:"flex",alignItems:"center",gap:6}}>
                <i className="ti ti-copy" style={{fontSize:14}} aria-hidden="true"></i> Copiar cita
              </button>
            </div>
          </div>
        </div>
      )}
 
      {/* Add/Edit Form Modal */}
      {showForm && (
        <div style={{position:"fixed",inset:0,background:"rgba(0,0,0,0.4)",display:"flex",alignItems:"center",justifyContent:"center",zIndex:1000,padding:"1rem"}} onClick={e => e.target===e.currentTarget && setShowForm(false)}>
          <div style={{background:"var(--color-background-primary)",border:"0.5px solid var(--color-border-tertiary)",borderRadius:"var(--border-radius-lg)",padding:"1.5rem",width:"100%",maxWidth:560,maxHeight:"90vh",overflowY:"auto"}}>
            <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:"1.25rem"}}>
              <h2 style={{fontSize:17,fontWeight:500,margin:0}}>{editRef ? "Editar referencia" : "Nueva referencia"}</h2>
              <button onClick={() => setShowForm(false)} aria-label="Cerrar formulario"><i className="ti ti-x" aria-hidden="true"></i></button>
            </div>
            <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:12}}>
              {[["Título*", "titulo", "text", 1], ["Autor", "autor", "text", 1], ["Año", "year", "text"], ["País", "pais", "text"], ["Editorial", "editorial", "text"], ["DOI", "doi", "text"], ["URL", "url", "url"]].map(([lbl, key, type, full]) => (
                <div key={key} style={{gridColumn: full ? "1/-1" : "auto"}}>
                  <label style={{fontSize: 12, color: "var(--color-text-secondary)", display: "block", marginBottom: 4}}>{lbl}</label>
                  <input type={type} value={newRef[key]} onChange={e => setNewRef(r => ({ ...r, [key]: e.target.value }))} style={{width: "100%"}} />
                </div>
              ))}
              <div>
                <label style={{fontSize:12,color:"var(--color-text-secondary)",display:"block",marginBottom:4}}>Área</label>
                <input list="areas-list" value={newRef.area || ""} onChange={e => setNewRef(r => ({...r,area:e.target.value}))} style={{width:"100%"}} />
                <datalist id="areas-list">{areas.map(a => <option key={a} value={a} />)}</datalist>
              </div>
              <div>
                <label style={{fontSize:12,color:"var(--color-text-secondary)",display:"block",marginBottom:4}}>Materia</label>
                <input list="materias-list" value={newRef.materia || ""} onChange={e => setNewRef(r => ({...r,materia:e.target.value}))} style={{width:"100%"}} />
                <datalist id="materias-list">{materias.map(m => <option key={m} value={m} />)}</datalist>
              </div>
              <div>
                <label style={{fontSize:12,color:"var(--color-text-secondary)",display:"block",marginBottom:4}}>Tipo</label>
                <select value={newRef.tipo} onChange={e => setNewRef(r => ({...r,tipo:e.target.value}))} style={{width:"100%"}}>
                  <option value="libro">Libro</option>
                  <option value="web">Página web</option>
                  <option value="articulo">Artículo</option>
                </select>
              </div>
              <div>
                <label style={{fontSize:12,color:"var(--color-text-secondary)",display:"block",marginBottom:4}}>Semestre</label>
                <select value={newRef.semestre} onChange={e => setNewRef(r => ({...r,semestre:e.target.value}))} style={{width:"100%"}}>
                  {semestres.map(s => <option key={s} value={s}>{semLabel(s)} — {groupLabel(s)}</option>)}
                </select>
              </div>
              <div style={{gridColumn:"1/-1"}}>
                <label style={{fontSize:12,color:"var(--color-text-secondary)",display:"block",marginBottom:4}}>Temas</label>
                <input value={newRef.tema} onChange={e => setNewRef(r => ({...r,tema:e.target.value}))} style={{width:"100%"}} placeholder="Ej: 1,2,3,4" />
              </div>
            </div>
            <div style={{display:"flex",gap:10,marginTop:"1.25rem",justifyContent:"flex-end"}}>
              <button onClick={() => setShowForm(false)}>Cancelar</button>
              <button onClick={handleSaveRef} style={{background:"var(--color-background-info)",color:"var(--color-text-info)",border:"0.5px solid var(--color-border-info)",fontWeight:500,padding:"8px 20px"}}>
                {editRef ? "Guardar cambios" : "Agregar referencia"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
 