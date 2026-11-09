"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import type { Link as ProfileLink, Profile } from "@/lib/defaults";
import { LinksSettings, Overview, ProfileSettings } from "./panels";
import AppearanceSettings from "./appearance";
import BrowserSettings from "./browser";
import AnalyticsPanel from "./analytics";
import type { UploadAsset } from "./image-field";
import Tools from "./tools";

type Section = "overview" | "profile" | "links" | "appearance" | "browser" | "insights" | "tools";

const navigation: { id: Section; label: string; icon: string; group: string }[] = [
  { id: "overview", label: "Overview", icon: "⌂", group: "WORKSPACE" },
  { id: "profile", label: "Profile", icon: "◉", group: "WORKSPACE" },
  { id: "links", label: "My links", icon: "↗", group: "WORKSPACE" },
  { id: "insights", label: "Insights", icon: "▤", group: "WORKSPACE" },
  { id: "appearance", label: "Appearance", icon: "◐", group: "CUSTOMIZE" },
  { id: "browser", label: "Browser & SEO", icon: "⌕", group: "CUSTOMIZE" },
];

const descriptions: Record<Section, string> = {
  tools: "Language, backups and password settings.",
  overview: "Your profile at a glance. Changes save automatically.",
  profile: "Make your profile yours. Your updates save automatically.",
  links: "Add, organize, and switch your links on or off.",
  insights: "See how many people visit your page and which links they tap.",
  appearance: "Choose every colour, shape, and font that feel like you.",
  browser: "Control your tab icon, tab colour, search results, and link previews.",
};

export default function AdminEditor({ initial }: { initial: Profile }) {
  const [profile, setProfile] = useState(initial);
  const [section, setSection] = useState<Section>("overview");
  const [saveState, setSaveState] = useState("All changes saved");
  useEffect(() => {
    if (saveState === "All changes saved") return;
    const warn = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = ""; };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [saveState]);
  const [previewKey, setPreviewKey] = useState(0);
  const [uploads, setUploads] = useState<Record<string, string>>({});
  const revision = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const saveQueue = useRef<Promise<void>>(Promise.resolve());

  const persist = useCallback((snapshot: Profile, version: number) => {
    saveQueue.current = saveQueue.current.catch(() => undefined).then(async () => {
      if (version !== revision.current) return;
      setSaveState("Saving changes…");
      try {
        const res = await fetch("/api/profile", { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify(snapshot) });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Unable to save changes.");
        if (version === revision.current) {
          setSaveState("All changes saved");
          setUploads(statuses => Object.fromEntries(Object.entries(statuses).map(([key, value]) => [key, value.endsWith("uploaded. Saving…") ? "Saved to your profile" : value])));
          setPreviewKey(key => key + 1);
        }
      } catch (error) {
        if (version === revision.current) setSaveState(error instanceof Error ? error.message : "Unable to save changes.");
      }
    });
    return saveQueue.current;
  }, []);

  useEffect(() => {
    if (revision.current === 0) return;
    const version = revision.current;
    const snapshot = structuredClone(profile);
    timer.current = setTimeout(() => { void persist(snapshot, version); }, 700);
    return () => { if (timer.current) clearTimeout(timer.current); };
  }, [profile, persist]);

  const changeProfile = (update: (current: Profile) => Profile) => {
    revision.current += 1;
    setSaveState("Unsaved changes");
    setProfile(update);
  };

  const updateProfile = (key: "title" | "description" | "avatar", value: string) => changeProfile(p => ({ ...p, [key]: value }));
  const updateCopy = (key: keyof Profile["copy"], value: string) => changeProfile(p => ({ ...p, copy: { ...p.copy, [key]: value } }));
  const updateVisibility = (key: keyof Profile["visibility"], value: boolean) => changeProfile(p => ({ ...p, visibility: { ...p.visibility, [key]: value } }));
  const updateTheme = <K extends keyof Profile["theme"]>(key: K, value: Profile["theme"][K]) => changeProfile(p => ({ ...p, theme: { ...p.theme, [key]: value } }));
  const updateSeo = (key: keyof Profile["seo"], value: string) => changeProfile(p => ({ ...p, seo: { ...p.seo, [key]: value } }));
  const updateLink = (index: number, update: Partial<ProfileLink>) => changeProfile(p => ({ ...p, links: p.links.map((item, i) => i === index ? { ...item, ...update } : item) }));

  const uploadAsset: UploadAsset = (target, file, apply) => {
    setUploads(status => ({ ...status, [target]: "Uploading…" }));
    void (async () => {
      try {
        const form = new FormData(); form.set("file", file);
        const response = await fetch("/api/admin/assets", { method: "POST", body: form });
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || "Upload failed.");
        apply(result.src);
        setUploads(status => ({ ...status, [target]: `${file.name} uploaded. Saving…` }));
      } catch (error) {
        setUploads(status => ({ ...status, [target]: error instanceof Error ? error.message : "Upload failed." }));
      }
    })();
  };

  const saveNow = () => {
    if (timer.current) clearTimeout(timer.current);
    void persist(structuredClone(profile), revision.current);
  };

  const moveLink = (index: number, direction: -1 | 1) => changeProfile(p => {
    const links = [...p.links];
    const next = index + direction;
    if (next < 0 || next >= links.length) return p;
    [links[index], links[next]] = [links[next], links[index]];
    return { ...p, links };
  });

  const addLink = () => changeProfile(p => ({
    ...p,
    links: [...p.links, { id: crypto.randomUUID(), title: "New link", subtitle: "Add a short description", kind: "link", value: "https://", url: "", icon: "website", enabled: true }],
  }));
  const removeLink = (index: number) => changeProfile(p => ({ ...p, links: p.links.filter((_, i) => i !== index) }));

  const visibleCount = profile.links.filter(link => link.enabled !== false && link.url.trim()).length;
  const hiddenCount = profile.links.length - visibleCount;
  const selected = navigation.find(item => item.id === section)!;
  const initialLetter = profile.title.trim().charAt(0).toUpperCase() || "B";

  return (
    <main className="dashboard">
      <aside className="dashboard-sidebar">
        <Link className="dashboard-brand" href="/" aria-label="Viola Agency dashboard home" data-ui-aria-label="copy-6e9fc5fa4b4a">
          <span className="dashboard-brand-mark" data-ui-copy="copy-5323bdc0e22e">V</span>
          <span><strong data-ui-copy="copy-240d66965275">Viola Agency</strong><small data-ui-copy="copy-ef24c926a3ae">YOUR LINK SPACE</small></span>
        </Link>

        <div className="sidebar-profile">
          <span className="sidebar-avatar">{initialLetter}</span>
          <span className="sidebar-profile-copy"><strong>{profile.title || <span data-ui-copy="copy-076a5ac1f523">{"Your profile"}</span>}</strong><small data-ui-copy="copy-13960f51b77f">Personal workspace</small></span>
          <span className="sidebar-menu" aria-hidden="true" data-ui-copy="copy-33354bcc0ab6">···</span>
        </div>

        <nav className="dashboard-nav" aria-label="Dashboard sections" data-ui-aria-label="copy-4e2eb4951665">
          {navigation.map((item, index) => (
            <div key={item.id}>
              {(index === 0 || navigation[index - 1].group !== item.group) && <p className="nav-group-label">{item.group}</p>}
              <button className={`nav-item${section === item.id ? " active" : ""}`} aria-current={section === item.id ? "page" : undefined} onClick={() => setSection(item.id)}>
                <span className="nav-icon">{item.icon}</span>
                <span>{item.label}</span>
                {item.id === "links" && <span className="nav-count">{visibleCount}</span>}
              </button>
            </div>
          ))}
        </nav>

        <div className="sidebar-bottom"><span className="help-mark" data-ui-copy="copy-06259e8ea6ee">?</span><span><strong data-ui-copy="copy-89f605769896">Need a hand?</strong><small data-ui-copy="copy-55ef2b9c3d03">Your profile, your rules.</small></span></div>

        <div className="sidebar-user">
          <span className="user-avatar" data-ui-copy="copy-ffb6f87c6485">A</span>
          <span className="sidebar-profile-copy"><strong data-ui-copy="copy-cb49d140be80">Administrator</strong><small data-ui-copy="copy-5e56002fdfc6">Profile owner</small></span>
        </div>
      </aside>

      <section className="dashboard-main">
        <header className="dashboard-topbar">
          <div className="breadcrumbs"><span data-ui-copy="copy-674705823b5a">Workspace</span><span data-ui-copy="copy-12e0772495a7">/</span><strong>{selected.label}</strong></div>
          <div className="topbar-actions">
            <span className="save-indicator" role="status"><i className={saveState === "All changes saved" ? "saved" : "pending"} />{saveState}</span>
            <button className="save-button" onClick={saveNow} data-ui-copy="copy-8c0c0b56931a">Save changes</button>
            <Link className="view-profile-button" href="/" target="_blank">View profile <span data-ui-copy="copy-625b6ec24ba6">↗</span></Link>
          </div>
        </header>

        <div className="dashboard-content">
          <div className="editor-column">
            <div className="section-heading">
              <div>
                <p className="section-eyebrow">{selected.group}</p>
                <h1>{section === "overview" ? `Welcome back, ${profile.title.split(" ")[0] || "there"}` : selected.label}</h1>
                <p>{descriptions[section]}</p>
              </div>
            </div>

            {section === "overview" && <Overview profile={profile} visibleCount={visibleCount} hiddenCount={hiddenCount} onSelect={next => setSection(next as Section)} previewKey={previewKey} />}
            {section === "profile" && <ProfileSettings profile={profile} update={updateProfile} updateCopy={updateCopy} updateVisibility={updateVisibility} upload={uploadAsset} uploads={uploads} />}
            {section === "links" && <LinksSettings links={profile.links} update={updateLink} add={addLink} remove={removeLink} move={moveLink} upload={uploadAsset} uploads={uploads} />}
            {section === "insights" && <AnalyticsPanel profile={profile} />}
            {section === "tools" && <Tools profile={profile} replace={next => changeProfile(() => next)} />}
            {section === "appearance" && <AppearanceSettings profile={profile} update={updateTheme} />}
            {section === "browser" && <BrowserSettings profile={profile} updateSeo={updateSeo} updateTheme={updateTheme} upload={uploadAsset} uploads={uploads} />}
          </div>

          <aside className="preview-column">
            <div className="preview-card">
              <div className="preview-heading">
                <div><strong data-ui-copy="copy-f6b893e9bddb">Live preview</strong><small data-ui-copy="copy-32b4ef74ea89">Updates after each save</small></div>
                <span className="preview-live"><i /><span data-ui-copy="copy-08821b1ba025">LIVE</span></span>
              </div>
              <div className="preview-frame"><iframe key={previewKey} src="/" title="Live profile preview" data-ui-title="copy-a6b44160057d" /></div>
              <Link className="preview-open" href="/" target="_blank">Open public profile <span data-ui-copy="copy-625b6ec24ba6">↗</span></Link>
            </div>
            <div className="quick-tip">
              <span data-ui-copy="copy-8f21b46630fb">✦</span>
              <p><strong data-ui-copy="copy-9de1587de06b">Quick tip</strong><br /><span data-ui-copy="copy-5ca2bd74409c">Keep your most important link at the top. Use the arrows in My links to reorder.</span></p>
            </div>
          </aside>
        </div>
      </section>
    </main>
  );
}
