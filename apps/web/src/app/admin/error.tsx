"use client";
import {adminVi as copy} from "@/i18n/admin-vi";
export default function AdminError({reset}:{reset:()=>void}){return <section role="alert" className="rounded-xl border bg-white p-6"><p>{copy.loadError}</p><button className="primary-button mt-4" onClick={reset}>{copy.retry}</button></section>;}
