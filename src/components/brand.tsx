import { Zap } from "lucide-react";
import Link from "next/link";

export function Brand() {
  return <Link href="/dashboard" className="brand"><span className="brand-mark"><Zap size={18} fill="currentColor" /></span>AutoReply<span className="brand-period">.</span></Link>;
}
