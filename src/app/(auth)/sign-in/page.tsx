import { FlaskConical } from "lucide-react";
import { SignInForm } from "./sign-in-form";

export const metadata = { title: "Sign in" };

export default function SignInPage() {
  return <main className="sign-in"><div className="panel sign-in-panel"><span className="brand-mark"><FlaskConical size={19} /></span><h1>Sign in to AutoReply</h1><p>Use your workspace owner credentials.</p><SignInForm /></div></main>;
}
