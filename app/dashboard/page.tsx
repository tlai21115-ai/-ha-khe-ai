import Link from "next/link";
import {redirect} from "next/navigation";
import {currentUser} from "@/lib/auth";
import {modules} from "@/lib/modules";
export default async function Dashboard(){if(!await currentUser())redirect("/login");return <><h1 className="heading">Trung tâm điều hành</h1><p className="muted">HÀ KHÊ AI v2.0 — DEVELOPMENT</p><div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(220px,1fr))",gap:16}}>{Object.entries(modules).map(([key,m])=><Link className="card" key={key} href={"/dashboard/"+key}><h2>{m.title}</h2><p>{m.description}</p></Link>)}<Link className="card" href="/dashboard/assistant">Trợ lý AI</Link></div></>}
