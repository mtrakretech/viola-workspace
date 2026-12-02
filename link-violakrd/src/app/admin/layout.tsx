import "./workspace-admin.css";
import { WorkspaceTheme } from './workspace-theme';
export default function AdminLayout({children}:{children:React.ReactNode}) {
  return <><WorkspaceTheme />{children}</>;
}
