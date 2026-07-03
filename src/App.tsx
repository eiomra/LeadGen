import React, { useEffect, useState } from "react";
import {
  BarChart3,
  CheckCircle2,
  ChevronDown,
  CircleGauge,
  Database,
  Download,
  FileDown,
  Globe2,
  Inbox,
  LayoutDashboard,
  LogOut,
  Mail,
  MailCheck,
  MousePointerClick,
  Pencil,
  Plus,
  Search,
  Send,
  Settings,
  ShieldCheck,
  Trash2,
  Upload,
  Users,
} from "lucide-react";
import {
  Area,
  AreaChart as RechartsAreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { apiDelete, apiGet, apiPost, apiPut } from "./api.js";

const navItems = [
  { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
  { id: "workspaces", label: "Workspaces", icon: Database },
  { id: "leads", label: "Leads Database", icon: Users },
  { id: "import", label: "Import Leads", icon: Upload },
  { id: "scraper", label: "Website Scraper", icon: Globe2 },
  { id: "verify", label: "Email Verify", icon: MailCheck },
  { id: "campaign", label: "Campaign Builder", icon: Mail },
  { id: "outbox", label: "Sending Outbox", icon: Send },
  { id: "inbox", label: "Inbox Replies", icon: Inbox },
  { id: "reports", label: "Reports", icon: BarChart3 },
  { id: "settings", label: "Settings", icon: Settings },
];

function pageFromLocation() {
  const page = window.location.hash.replace(/^#\/?/, "");
  return navItems.some((item) => item.id === page) ? page : "dashboard";
}

const emailPerformanceData = [
  { day: "Mon", sent: 1200, opens: 510, replies: 92, clicks: 36, bounces: 18 },
  { day: "Tue", sent: 1540, opens: 682, replies: 128, clicks: 48, bounces: 22 },
  { day: "Wed", sent: 1380, opens: 590, replies: 103, clicks: 42, bounces: 20 },
  { day: "Thu", sent: 1820, opens: 814, replies: 156, clicks: 61, bounces: 28 },
  { day: "Fri", sent: 1680, opens: 706, replies: 141, clicks: 55, bounces: 24 },
  { day: "Sat", sent: 940, opens: 366, replies: 62, clicks: 24, bounces: 14 },
  { day: "Sun", sent: 1120, opens: 470, replies: 84, clicks: 31, bounces: 16 },
];

type ImportSummary = {
  rows_detected: number;
  rows_imported: number;
  duplicates: number;
  missing_email: number;
};

type VerificationResult = {
  lead_id?: string;
  email: string;
  syntax_valid: boolean;
  domain_valid: boolean;
  mx_found: boolean;
  mailbox_status: string;
  risk: string;
};

function App() {
  const [authMode, setAuthMode] = useState("login");
  const [isAuthed, setIsAuthed] = useState(() => Boolean(localStorage.getItem("leadgen_session")));
  const [active, setActive] = useState(pageFromLocation);
  const [leads, setLeads] = useState([]);
  const [apiStatus, setApiStatus] = useState("checking");
  const [search, setSearch] = useState("");
  const [activeSegment, setActiveSegment] = useState("All");
  const [workspaces, setWorkspaces] = useState([]);
  const [reports, setReports] = useState(null);
  const [campaignList, setCampaignList] = useState([]);
  const [outboxItems, setOutboxItems] = useState([]);
  const [inboxMessages, setInboxMessages] = useState([]);

  async function refreshLeads(nextSearch = search, workspace = activeSegment) {
    try {
      const params = new URLSearchParams();
      if (nextSearch.trim()) params.set("search", nextSearch.trim());
      if (workspace !== "All") params.set("workspace", workspace);
      const data = await apiGet(`/api/leads${params.toString() ? `?${params.toString()}` : ""}`);
      setLeads(toClientLeads(data.leads || []));
      setApiStatus("online");
    } catch {
      setApiStatus("offline");
    }
  }

  async function refreshReports(workspace = activeSegment) {
    try {
      const query = workspace !== "All" ? `?workspace=${encodeURIComponent(workspace)}` : "";
      const data = await apiGet(`/api/reports${query}`);
      setReports(data.metrics);
    } catch {
      setReports(null);
    }
  }

  async function refreshCampaigns() {
    try {
      const data = await apiGet("/api/campaigns");
      setCampaignList(data.campaigns || []);
    } catch {
      setCampaignList([]);
    }
  }

  async function refreshOutbox() {
    try {
      const data = await apiGet("/api/outbox");
      setOutboxItems(data.outbox || []);
    } catch {
      setOutboxItems([]);
    }
  }

  async function refreshInbox() {
    try {
      const data = await apiGet("/api/inbox");
      setInboxMessages(data.messages || []);
    } catch {
      setInboxMessages([]);
    }
  }

  async function refreshWorkspaces() {
    try {
      const data = await apiGet("/api/workspaces");
      setWorkspaces(data.workspaces || []);
    } catch {
      setWorkspaces([]);
    }
  }

  useEffect(() => {
    if (!isAuthed) return;
    refreshLeads();
    refreshReports();
    refreshCampaigns();
    refreshOutbox();
    refreshInbox();
    refreshWorkspaces();
  }, [isAuthed]);

  useEffect(() => {
    if (!isAuthed) return;
    refreshReports(activeSegment);
  }, [activeSegment, isAuthed]);

  useEffect(() => {
    if (!isAuthed) return;
    const timer = window.setTimeout(() => refreshLeads(search, activeSegment), 250);
    return () => window.clearTimeout(timer);
  }, [search, activeSegment, isAuthed]);

  useEffect(() => {
    function handleHashChange() {
      setActive(pageFromLocation());
    }

    window.addEventListener("hashchange", handleHashChange);
    return () => window.removeEventListener("hashchange", handleHashChange);
  }, []);

  function navigateToPage(id) {
    if (!navItems.some((item) => item.id === id)) return;
    setActive(id);
    if (window.location.hash !== `#/${id}`) {
      window.location.hash = `/${id}`;
    }
  }

  function logout() {
    localStorage.removeItem("leadgen_session");
    setIsAuthed(false);
  }

  if (!isAuthed) {
    return <AuthPage mode={authMode} setMode={setAuthMode} onEnter={() => setIsAuthed(true)} />;
  }

  const pageIndex = navItems.findIndex((item) => item.id === active);
  const activePage = navItems[pageIndex];
  const apiBase = import.meta.env.VITE_API_BASE || "http://127.0.0.1:8765";
  const segmentNames = workspaceNames(workspaces);
  const baseLeads = activeSegment === "All" ? leads : leads.filter((lead) => lead.segment === activeSegment);
  const baseMessages = activeSegment === "All" ? inboxMessages : inboxMessages.filter((message) => message.segment === activeSegment);
  const baseCampaigns = activeSegment === "All" ? campaignList : campaignList.filter((campaign) => campaign.segment === activeSegment);
  const baseOutbox = activeSegment === "All" ? outboxItems : outboxItems.filter((item) => item.segment === activeSegment);
  const scopedLeads = filterBySearch(baseLeads, search, ["firstName", "lastName", "email", "company", "website", "phone", "source", "status", "segment"]);
  const scopedMessages = filterBySearch(baseMessages, search, ["sender_email", "subject", "body", "intent", "company", "segment"]);
  const scopedCampaigns = filterBySearch(baseCampaigns, search, ["name", "segment", "status"]);
  const scopedOutbox = filterBySearch(baseOutbox, search, ["recipient_email", "subject", "body", "status", "company", "segment"]);
  const activePrimaryAction = primaryAction(active);

  async function refreshWorkspaceData(workspace = activeSegment) {
    await Promise.all([
      refreshWorkspaces(),
      refreshLeads(search, workspace),
      refreshReports(workspace),
      refreshCampaigns(),
      refreshOutbox(),
      refreshInbox(),
    ]);
  }

  function exportCurrentView() {
    const params = new URLSearchParams();
    if (search.trim()) params.set("search", search.trim());
    if (activeSegment !== "All") params.set("workspace", activeSegment);
    const endpoint = active === "reports"
      ? `/api/reports/export${activeSegment !== "All" ? `?workspace=${encodeURIComponent(activeSegment)}` : ""}`
      : `/api/leads/export${params.toString() ? `?${params.toString()}` : ""}`;
    window.open(`${apiBase}${endpoint}`, "_blank", "noopener,noreferrer");
  }

  function runPrimaryAction() {
    if (active === "dashboard") navigateToPage("leads");
    if (active === "leads") window.dispatchEvent(new CustomEvent("leadgen:add-lead"));
    if (active === "reports") exportCurrentView();
    if (active === "settings") window.dispatchEvent(new CustomEvent("leadgen:save-settings"));
  }

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-mark">LG</div>
          <div>
            <strong>LeadGen System</strong>
            <span>Your own outreach platform</span>
          </div>
        </div>

        <div className="workspace-card">
          <small>Workspace</small>
          <b>{activeSegment === "All" ? "All lead groups" : activeSegment}</b>
        </div>

        <nav className="nav-list" aria-label="Main navigation">
          {navItems.map((item, index) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                className={`nav-item ${active === item.id ? "active" : ""}`}
                onClick={() => navigateToPage(item.id)}
              >
                <span className="nav-icon">
                  <Icon size={16} />
                </span>
                <span>{item.label}</span> 
              </button>
            );
          })}
        </nav>

        <div className="sidebar-health">
          <p>{activeSegment === "All" ? "All workspace" : activeSegment}</p>
          <div className="sidebar-stats">
            <span><b>{scopedLeads.length}</b> leads</span>
            <span><b>{scopedLeads.filter((lead) => lead.status === "Verified").length}</b> verified</span>
            <span><b>{scopedOutbox.filter((item) => item.status === "queued").length}</b> queued</span>
          </div>
        </div>
      </aside>

      <main className="main-area">
        <header className="topbar">
          <div>
            <div className="crumb">
              <span>Step {pageIndex + 1} of {navItems.length}</span>
              <p>{pageSubtitle(active)}</p>
            </div>
            <h1>{activePage.label === "Reports" ? "Reports and analytics" : activePage.label}</h1>
          </div>
          <div className="top-actions">
            <label className="search-box">
              <Search size={16} />
              <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search leads, campaigns, sites" />
            </label>
            <button className="ghost-button" onClick={exportCurrentView}>
              <Download size={16} />
              Export
            </button>
            {activePrimaryAction && (
              <button className="primary-button" onClick={runPrimaryAction}>
                <Plus size={16} />
                {activePrimaryAction}
              </button>
            )}
            <button className="icon-button" onClick={logout} title="Log out">
              <LogOut size={18} />
            </button>
          </div>
        </header>

        <section className="content">
          {apiStatus === "offline" && (
            <div className="api-warning">
              Node API or PostgreSQL is not reachable. Start Postgres, then run <b>npm run dev:api</b>.
            </div>
          )}
          <WorkspaceSwitcher
            workspaces={workspaces}
            active={activeSegment}
            onChange={setActiveSegment}
            onCreated={async (name) => {
              await refreshWorkspaces();
              setActiveSegment(name);
            }}
          />
          <ProgressBar activeIndex={pageIndex} onSelect={navigateToPage} />
          {active === "dashboard" && <Dashboard leads={scopedLeads} metrics={reports} activeSegment={activeSegment} />}
          {active === "workspaces" && (
            <WorkspacesPage
              workspaces={workspaces}
              search={search}
              activeSegment={activeSegment}
              onSelect={setActiveSegment}
              onChanged={refreshWorkspaceData}
            />
          )}
          {active === "leads" && <LeadsDatabase leads={scopedLeads} onChanged={() => refreshLeads()} activeSegment={activeSegment} />}
          {active === "import" && <ImportLeads onImported={refreshLeads} activeSegment={activeSegment} />}
          {active === "scraper" && <WebsiteScraper onScraped={refreshLeads} activeSegment={activeSegment} />}
          {active === "verify" && <EmailVerify onVerified={refreshLeads} leads={scopedLeads} activeSegment={activeSegment} />}
          {active === "campaign" && <CampaignBuilder campaigns={scopedCampaigns} leads={scopedLeads} activeSegment={activeSegment} segments={segmentNames} onChanged={refreshCampaigns} />}
          {active === "outbox" && <SendingOutbox outbox={scopedOutbox} campaigns={scopedCampaigns} leads={scopedLeads} activeSegment={activeSegment} onChanged={refreshOutbox} />}
          {active === "inbox" && <InboxReplies messages={scopedMessages} outbox={scopedOutbox} leads={scopedLeads} onChanged={async () => { await refreshInbox(); await refreshOutbox(); }} />}
          {active === "reports" && <ReportsAnalytics metrics={reports} leads={scopedLeads} activeSegment={activeSegment} />}
          {active === "settings" && <SettingsPage />}
        </section>
      </main>
    </div>
  );
}

function AuthPage({ mode, setMode, onEnter }) {
  const isSignup = mode === "signup";
  const [email, setEmail] = useState("local@example.com");
  const [password, setPassword] = useState("local");
  const [name, setName] = useState("Local User");
  const [message, setMessage] = useState("");

  async function submit() {
    setMessage("Signing in...");
    try {
      const data = await apiPost(isSignup ? "/api/auth/signup" : "/api/auth/login", { name, email, password });
      localStorage.setItem("leadgen_session", JSON.stringify({ user: data.user, token: data.token, saved_at: new Date().toISOString() }));
      setMessage("");
      onEnter();
    } catch (error) {
      setMessage(error.message);
    }
  }

  return (
    <div className="auth-page">
      <section className="auth-story">
        <div className="auth-brand">
          <div className="brand-mark">LG</div>
          <b>LeadGen System</b>
        </div>
        <div>
          <h1>{isSignup ? "Launch your own outreach engine." : "Welcome back to your growth workspace."}</h1>
          <p>
            {isSignup
              ? "Import CSV or JSON lead files, scrape website lists, verify emails, build campaigns, and track replies from one local-first system."
              : "Pick up from your latest imports, website crawls, verified contacts, campaigns, and booked replies."}
          </p>
        </div>
        <AnalyticsPreview />
      </section>
      <section className="auth-panel">
        <h2>{isSignup ? "Create account" : "Sign in"}</h2>
        <p>{isSignup ? "Start with your workspace details." : "Use your email and password to continue."}</p>
        {isSignup && <input className="auth-input" placeholder="Full name" value={name} onChange={(event) => setName(event.target.value)} />}
        <input className="auth-input" placeholder="Email address" value={email} onChange={(event) => setEmail(event.target.value)} />
        <input className="auth-input" placeholder="Password" type="password" value={password} onChange={(event) => setPassword(event.target.value)} />
        <button className="auth-submit" onClick={submit}>
          {isSignup ? "Create workspace" : "Sign in"}
        </button>
        {message && <p className="panel-note auth-message">{message}</p>}
        <button className="link-button" onClick={() => setMode(isSignup ? "login" : "signup")}>
          {isSignup ? "Already have an account? Sign in" : "New here? Create an account"}
        </button>
      </section>
    </div>
  );
}

function WorkspaceSwitcher({ workspaces, active, onChange, onCreated }) {
  const [name, setName] = useState("");
  const [message, setMessage] = useState("");
  const segments = ["All", ...workspaces.map((workspace) => workspace.name)];

  async function createWorkspace() {
    const trimmed = name.trim();
    if (!trimmed) {
      setMessage("Name the workspace first.");
      return;
    }
    setMessage("Creating...");
    try {
      await apiPost("/api/workspaces", { name: trimmed });
      setName("");
      setMessage("");
      await onCreated(trimmed);
    } catch (error) {
      setMessage(error.message);
    }
  }

  return (
    <div className="workspace-switcher">
      <div>
        <small>Lead workspace</small>
        <b>{active === "All" ? "All groups" : active}</b>
      </div>
      <div className="workspace-tabs">
        {segments.map((segment) => (
          <button key={segment} className={active === segment ? "active" : ""} onClick={() => onChange(segment)}>
            {segment}
          </button>
        ))}
      </div>
      <div className="workspace-create">
        <input value={name} onChange={(event) => setName(event.target.value)} placeholder="New workspace name" />
        <button onClick={createWorkspace}>Create</button>
        {message && <span>{message}</span>}
      </div>
    </div>
  );
}

function WorkspacesPage({ workspaces, search, activeSegment, onSelect, onChanged }) {
  const [drafts, setDrafts] = useState({});
  const [message, setMessage] = useState("");
  const visibleWorkspaces = filterBySearch(workspaces, search, ["name", "description"]);
  const totalLeads = workspaces.reduce((sum, workspace) => sum + Number(workspace.lead_count || 0), 0);

  useEffect(() => {
    setDrafts(Object.fromEntries(workspaces.map((workspace) => [
      workspace.id,
      { name: workspace.name || "", description: workspace.description || "" },
    ])));
  }, [workspaces]);

  function updateDraft(id, key, value) {
    setDrafts((current) => ({
      ...current,
      [id]: {
        ...(current[id] || {}),
        [key]: value,
      },
    }));
  }

  async function saveWorkspace(workspace) {
    const draft = drafts[workspace.id] || {};
    const nextName = String(draft.name || "").trim();
    if (!nextName) {
      setMessage("Workspace name is required.");
      return;
    }

    setMessage("Saving workspace...");
    try {
      await apiPut(`/api/workspaces/${workspace.id}`, {
        name: nextName,
        description: String(draft.description || "").trim(),
      });
      if (activeSegment === workspace.name) onSelect(nextName);
      await onChanged(activeSegment === workspace.name ? nextName : activeSegment);
      setMessage("Workspace updated.");
    } catch (error) {
      setMessage(error.message);
    }
  }

  async function deleteWorkspaceRow(workspace) {
    if (workspaces.length <= 1) {
      setMessage("At least one workspace is required.");
      return;
    }
    if (!window.confirm(`Delete ${workspace.name}? Leads and campaigns will be detached from this workspace.`)) return;

    setMessage("Deleting workspace...");
    try {
      await apiDelete(`/api/workspaces/${workspace.id}`);
      const nextActive = activeSegment === workspace.name ? "All" : activeSegment;
      if (activeSegment === workspace.name) onSelect(nextActive);
      await onChanged(nextActive);
      setMessage("Workspace deleted.");
    } catch (error) {
      setMessage(error.message);
    }
  }

  return (
    <div className="page-grid">
      <div className="metrics-row">
        <Metric label="Workspaces" value={workspaces.length} trend="Admin managed" />
        <Metric label="Assigned leads" value={totalLeads} trend="Live count" />
        <Metric label="Active view" value={activeSegment === "All" ? "All" : activeSegment} trend="Current" />
        <Metric label="Search matches" value={visibleWorkspaces.length} trend={search.trim() ? "Filtered" : "All"} />
      </div>
      <Panel className="span-12" title="Workspace directory" meta="Create, edit, delete, select">
        {message && <p className="panel-note workspace-message">{message}</p>}
        {visibleWorkspaces.length ? (
          <DataTable
            headers={["Workspace", "Description", "Leads", "Open", "Actions"]}
            rows={visibleWorkspaces.map((workspace) => {
              const draft = drafts[workspace.id] || { name: workspace.name || "", description: workspace.description || "" };
              return [
                <input
                  className="inline-edit"
                  value={draft.name}
                  onChange={(event) => updateDraft(workspace.id, "name", event.target.value)}
                  aria-label={`Name for ${workspace.name}`}
                />,
                <input
                  className="inline-edit"
                  value={draft.description}
                  onChange={(event) => updateDraft(workspace.id, "description", event.target.value)}
                  placeholder="Optional description"
                  aria-label={`Description for ${workspace.name}`}
                />,
                workspace.lead_count || 0,
                <button className="table-action" onClick={() => onSelect(workspace.name)}>Open</button>,
                <span className="table-button-group">
                  <button className="table-action icon-action" onClick={() => saveWorkspace(workspace)} title="Save workspace">
                    <Pencil size={14} />
                  </button>
                  <button className="table-action icon-action danger-action" onClick={() => deleteWorkspaceRow(workspace)} title="Delete workspace">
                    <Trash2 size={14} />
                  </button>
                </span>,
              ];
            })}
          />
        ) : <EmptyState title="No matching workspaces" detail="Clear search or create a new workspace from the workspace switcher above." />}
      </Panel>
    </div>
  );
}

function ProgressBar({ activeIndex, onSelect }) {
  return (
    <div className="progress-strip">
      {navItems.map((item, index) => (
        <button
          key={item.id}
          className={`progress-card ${index < activeIndex ? "done" : ""} ${index === activeIndex ? "active" : ""}`}
          onClick={() => onSelect(item.id)}
        >
          <small>{String(index + 1).padStart(2, "0")}</small>
          <b>{item.label}</b>
        </button>
      ))}
    </div>
  );
}

function Dashboard({ leads, metrics, activeSegment }) {
  const totalLeads = metrics?.total_leads ?? leads.length;
  const importedLeads = leads.filter((lead) => ["CSV", "JSON"].includes(lead.source)).length;
  const scrapedLeads = leads.filter((lead) => lead.source === "Scraper").length;
  const verifiedLeads = metrics?.verified_leads ?? leads.filter((lead) => lead.status === "Verified").length;
  const meetings = leads.filter((lead) => ["Booked", "meeting_intent"].includes(lead.status)).length;
  const verifiedRate = percent(verifiedLeads, totalLeads);
  const sentRate = percent(metrics?.emails_sent || 0, totalLeads);
  const replyRate = `${metrics?.reply_rate || 0}%`;

  return (
    <div className="page-grid">
      <div className="metrics-row five">
        <SleekMetric label="Total leads" value={formatNumber(totalLeads)} color="violet" />
        <SleekMetric label="Imported leads" value={formatNumber(importedLeads)} color="teal" />
        <SleekMetric label="Scraped leads" value={formatNumber(scrapedLeads)} color="blue" />
        <SleekMetric label="Verified leads" value={formatNumber(verifiedLeads)} color="green" />
        <SleekMetric label="Meetings booked" value={formatNumber(meetings)} color="pink" />
      </div>
      <Panel className="span-6" title="Lead growth trajectory" meta="Import, scrape, verify, send">
        {leads.length ? (
          <DataTable
            headers={["Source", "Leads", "Verified", "Ready to email"]}
            rows={sourceSummaryRows(leads)}
          />
        ) : <EmptyState title="No lead trajectory yet" detail={`${activeSegment === "All" ? "No leads are available." : `${activeSegment} has no leads yet.`} Import, scrape, or add leads to build this view.`} />}
      </Panel>
      <Panel className="span-6" title="Conversion health" meta="Live operating score">
        {leads.length ? (
          <>
            <div className="radial-row">
              <Radial value={verifiedRate} color="violet" />
              <Radial value={sentRate} color="teal" />
              <Radial value={replyRate} color="blue" />
            </div>
            <div className="stack-list">
              <StatusRow label="Verified leads" badge={formatNumber(verifiedLeads)} type="green" />
              <StatusRow label="Emails sent" badge={formatNumber(metrics?.emails_sent || 0)} type="blue" />
              <StatusRow label="Queued emails" badge={formatNumber(metrics?.queued || 0)} type="teal" />
            </div>
          </>
        ) : <EmptyState title="No conversion data" detail="This workspace has no leads or email activity yet." />}
      </Panel>
      <Panel className="span-12" title="Recent activity" meta="One custom system workflow">
        {leads.length ? (
          <DataTable
            headers={["Company", "Email", "Source", "Status"]}
            rows={leads.slice(0, 8).map((lead) => [
              lead.company || "Unknown",
              lead.email || "Missing",
              lead.source,
              <Badge type={lead.status === "Verified" ? "green" : "blue"}>{lead.status}</Badge>,
            ])}
          />
        ) : <EmptyState title="Clean workspace" detail={`${activeSegment === "All" ? "No leads are available." : `${activeSegment} has no leads yet.`} Import, scrape, or add a lead to start.`} />}
      </Panel>
    </div>
  );
}

function LeadsDatabase({ leads, onChanged, activeSegment = "All" }) {
  const lanes = ["New", "Verified", "Campaign", "Contacted", "Replied", "Booked"];
  const [draft, setDraft] = useState(emptyLeadDraft(activeSegment));
  const [selectedId, setSelectedId] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    const listener = () => {
      setSelectedId("");
      setDraft(emptyLeadDraft(activeSegment));
      setMessage("Ready to add a lead.");
    };
    window.addEventListener("leadgen:add-lead", listener);
    return () => window.removeEventListener("leadgen:add-lead", listener);
  }, [activeSegment]);

  function selectLead(lead) {
    setSelectedId(String(lead.id));
    setDraft({
      first_name: lead.firstName || "",
      last_name: lead.lastName || "",
      email: lead.email || "",
      company: lead.company || "",
      website: lead.website || "",
      phone: lead.phone || "",
      source: lead.source || "Manual",
      status: lead.status || "New",
      segment: lead.segment || "",
      score: lead.score || 70,
    });
    setMessage("");
  }

  function updateDraft(field, value) {
    setDraft((current) => ({ ...current, [field]: field === "score" ? Number(value) || 0 : value }));
  }

  async function saveLead() {
    setMessage(selectedId ? "Saving lead..." : "Creating lead...");
    try {
      if (selectedId) {
        await apiPut(`/api/leads/${selectedId}`, draft);
      } else {
        await apiPost("/api/leads", draft);
      }
      setMessage(selectedId ? "Lead updated in PostgreSQL." : "Lead created in PostgreSQL.");
      await onChanged();
    } catch (error) {
      setMessage(error.message);
    }
  }

  async function removeLead() {
    if (!selectedId) return;
    setMessage("Deleting lead...");
    try {
      await apiDelete(`/api/leads/${selectedId}`);
      setSelectedId("");
      setDraft(emptyLeadDraft(activeSegment));
      setMessage("Lead deleted.");
      await onChanged();
    } catch (error) {
      setMessage(error.message);
    }
  }

  const laneCounts = Object.fromEntries(lanes.map((lane) => [lane, leads.filter((lead) => lead.status === lane).length]));

  return (
    <div className="page-grid">
      <Panel className="span-8" title="Lead pipeline" meta="From raw contact to meeting">
        <div className="kanban">
          {lanes.map((lane, index) => (
            <div className="lane" key={lane}>
              <h3>
                {lane}
                <span>{laneCounts[lane] || 0}</span>
              </h3>
              {leads.filter((lead) => lead.status === lane).slice(0, 3).map((lead) => (
                <article className="lead-card" key={`${lane}-${lead.id}`} onClick={() => selectLead(lead)}>
                  <b>{lead.company}</b>
                  <span>{lead.source} - score {Math.max(lead.score - index * 5, 55)}</span>
                </article>
              ))}
            </div>
          ))}
        </div>
      </Panel>
      <Panel className="span-4" title={selectedId ? "Edit lead" : "Add lead"} meta="Saved directly to PostgreSQL">
        <div className="field-grid one compact">
          <label className="field editable"><small>First name</small><input value={draft.first_name} onChange={(event) => updateDraft("first_name", event.target.value)} /></label>
          <label className="field editable"><small>Last name</small><input value={draft.last_name} onChange={(event) => updateDraft("last_name", event.target.value)} /></label>
          <label className="field editable"><small>Email</small><input value={draft.email} onChange={(event) => updateDraft("email", event.target.value)} /></label>
          <label className="field editable"><small>Company</small><input value={draft.company} onChange={(event) => updateDraft("company", event.target.value)} /></label>
          <label className="field editable"><small>Website</small><input value={draft.website} onChange={(event) => updateDraft("website", event.target.value)} /></label>
          <label className="field editable"><small>Phone</small><input value={draft.phone} onChange={(event) => updateDraft("phone", event.target.value)} /></label>
          <label className="field editable"><small>Source</small><input value={draft.source} onChange={(event) => updateDraft("source", event.target.value)} /></label>
          <label className="field editable"><small>Status</small><input value={draft.status} onChange={(event) => updateDraft("status", event.target.value)} /></label>
          <label className="field editable"><small>Segment</small><input value={draft.segment} onChange={(event) => updateDraft("segment", event.target.value)} /></label>
          <label className="field editable"><small>Score</small><input type="number" min="0" max="100" value={draft.score} onChange={(event) => updateDraft("score", event.target.value)} /></label>
        </div>
        <div className="button-row">
          <button className="wide-action inline" onClick={saveLead}>{selectedId ? "Save changes" : "Create lead"}</button>
          {selectedId && <button className="danger-button" onClick={removeLead}>Delete</button>}
        </div>
        {message && <p className="panel-note">{message}</p>}
      </Panel>
      <Panel className="span-12" title="Leads table" meta="Search, filter, edit, segment">
        <DataTable
          headers={["Name", "Company", "Email", "Source", "Status", "Segment", "Action"]}
          rows={leads.map((lead) => [
            `${lead.firstName} ${lead.lastName}`,
            lead.company,
            lead.email,
            lead.source,
            <Badge type={lead.status === "Verified" ? "green" : lead.status === "Replied" ? "purple" : "blue"}>
              {lead.status}
            </Badge>,
            lead.segment,
            <button className="table-action" onClick={() => selectLead(lead)}>Open</button>,
          ])}
        />
      </Panel>
    </div>
  );
}

function emptyLeadDraft(segment = "All") {
  return {
    first_name: "",
    last_name: "",
    email: "",
    company: "",
    website: "",
    phone: "",
    source: "Manual",
    status: "New",
    segment: segment === "All" ? "" : segment,
    score: 70,
  };
}

function ImportLeads({ onImported, activeSegment }) {
  const [fileName, setFileName] = useState("contacts.csv");
  const [rows, setRows] = useState([]);
  const [fileContent, setFileContent] = useState("");
  const [summary, setSummary] = useState<ImportSummary | null>(null);
  const [message, setMessage] = useState("");
  const workspaceName = activeSegment === "All" ? "" : activeSegment;

  useEffect(() => {
    setRows([]);
    setSummary(null);
    setMessage("");
  }, [activeSegment]);

  async function handleImport() {
    if (!workspaceName) {
      setMessage("Select or create a workspace before importing.");
      return;
    }
    if (!fileContent.trim()) {
      setMessage("Choose a CSV or JSON file first.");
      return;
    }
    setMessage("Importing...");
    try {
      const result = await apiPost("/api/import", { file_name: fileName, content: fileContent, workspace: workspaceName });
      setSummary(result.summary);
      setRows((result.preview || []).map((row) => [
        row.first_name || "",
        row.last_name || "",
        row.email || "",
        row.company || "",
        row.website || "",
        row.import_status || "ready",
      ]));
      setMessage(`Imported ${result.summary.rows_imported} rows.`);
      await onImported();
    } catch (error) {
      setMessage(error.message);
    }
  }

  function handleFile(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    setFileName(file.name);
    file.text().then((text) => {
      setFileContent(text);
      setRows(previewFileRows(file.name, text));
      setMessage("Preview loaded. Click Add ready contacts to save to PostgreSQL.");
    });
  }

  return (
    <div className="page-grid">
      <Panel className="span-4" title="Upload lead file" meta="CSV or JSON accepted">
        <label className="drop-zone">
          <FileDown size={32} />
          <strong>{fileName}</strong>
          <span>Choose CSV or JSON</span>
          <input type="file" accept=".csv,.json" onChange={handleFile} />
        </label>
        <div className="field-grid one compact">
          <Field label="Import destination" value={workspaceName || "Select a workspace"} />
          <Field label="Duplicate rule" value="Skip matching emails" />
        </div>
      </Panel>
      <Panel className="span-4" title="Map fields" meta="Match columns to contact data">
        <div className="mapping-grid">
          {[
            ["first_name", "First name"],
            ["last_name", "Last name"],
            ["email", "Email"],
            ["company", "Company"],
            ["website", "Website"],
            ["phone", "Phone"],
            ["industry", "Segment"],
            ["city", "Location"],
          ].map(([from, to]) => (
            <div className="map-item" key={from}>
              <span>{from}</span>
              <ChevronDown size={14} />
              <b>{to}</b>
            </div>
          ))}
        </div>
      </Panel>
      <Panel className="span-4" title="Import summary" meta="Preview before saving">
        <div className="field-grid one">
          <Field label="Rows detected" value={summary?.rows_detected ?? rows.length} />
          <Field label="Ready/imported" value={summary?.rows_imported ?? 0} />
          <Field label="Duplicates" value={summary ? `${summary.duplicates} skipped` : "0 skipped"} />
          <Field label="Missing email" value={summary ? `${summary.missing_email} need review` : "0 need review"} />
        </div>
        <button className="wide-action" onClick={handleImport}>Add ready contacts</button>
        {message && <p className="panel-note">{message}</p>}
      </Panel>
      <Panel className="span-12" title="Preview rows" meta="Validate data before import">
        {rows.length ? (
          <DataTable
            headers={["First name", "Last name", "Email", "Company", "Website", "Import status"]}
            rows={rows.map((row) => [
              row[0],
              row[1],
              row[2] || "Missing",
              row[3],
              row[4],
              <Badge type={row[5] === "Ready" ? "green" : row[5] === "Duplicate" ? "amber" : "red"}>{row[5]}</Badge>,
            ])}
          />
        ) : <EmptyState title="No import preview" detail={workspaceName ? `Choose a CSV or JSON file to import into ${workspaceName}.` : "Create or select a workspace before importing leads."} />}
      </Panel>
    </div>
  );
}

function WebsiteScraper({ onScraped, activeSegment }) {
  const [sites, setSites] = useState("");
  const [results, setResults] = useState([]);
  const [message, setMessage] = useState("");
  const [maxPages, setMaxPages] = useState(4);
  const [maxDepth, setMaxDepth] = useState(2);
  const [delaySeconds, setDelaySeconds] = useState(3);
  const [extractEmails, setExtractEmails] = useState(true);
  const [extractPhones, setExtractPhones] = useState(true);
  const [extractForms, setExtractForms] = useState(true);
  const [extractSocials, setExtractSocials] = useState(false);
  const parsedSites = sites.split(/\s+/).filter(Boolean).slice(0, 6);
  const workspaceName = activeSegment === "All" ? "" : activeSegment;

  useEffect(() => {
    setResults([]);
    setMessage("");
  }, [activeSegment]);

  async function startCrawl() {
    if (!workspaceName) {
      setMessage("Select or create a workspace before scraping.");
      return;
    }
    if (!sites.trim()) {
      setMessage("Paste at least one website first.");
      return;
    }
    setMessage("Running Node crawler...");
    try {
      const data = await apiPost("/api/scrape", { urls: sites, max_pages: maxPages, delay_seconds: delaySeconds, workspace: workspaceName });
      setResults((data.results || []).map((row) => [
        row.website,
        row.email || "none found",
        row.phone || "none found",
        row.contact_page || "not found",
        `${row.confidence || 0}%`,
        <Badge type={row.email ? "green" : "amber"}>{row.email ? "Add lead" : "Review"}</Badge>,
      ]));
      setMessage(`Crawl complete. ${data.results.length} site(s) processed.`);
      await onScraped();
    } catch (error) {
      setMessage(error.message);
    }
  }

  return (
    <div className="page-grid">
      <Panel className="span-4" title="Website list" meta="Paste or upload target sites">
        <textarea className="site-input" value={sites} onChange={(event) => setSites(event.target.value)} placeholder="https://example.com" />
        <Field label="Also accepts" value="CSV column: website_url" />
        <button className="wide-action" onClick={startCrawl}>Start crawl</button>
        {message && <p className="panel-note">{message}</p>}
      </Panel>
      <Panel className="span-4" title="Crawl settings" meta="Control how deep it runs">
        <div className="field-grid one compact">
          <label className="field editable"><small>Pages per site</small><input type="number" min="1" max="25" value={maxPages} onChange={(event) => setMaxPages(Number(event.target.value) || 1)} /></label>
          <label className="field editable"><small>Max depth</small><input type="number" min="1" max="5" value={maxDepth} onChange={(event) => setMaxDepth(Number(event.target.value) || 1)} /></label>
          <label className="field editable"><small>Delay seconds</small><input type="number" min="0" max="30" value={delaySeconds} onChange={(event) => setDelaySeconds(Number(event.target.value) || 0)} /></label>
          <label className="check-row"><input type="checkbox" checked={extractEmails} onChange={(event) => setExtractEmails(event.target.checked)} /> Emails</label>
          <label className="check-row"><input type="checkbox" checked={extractPhones} onChange={(event) => setExtractPhones(event.target.checked)} /> Phones</label>
          <label className="check-row"><input type="checkbox" checked={extractForms} onChange={(event) => setExtractForms(event.target.checked)} /> Forms</label>
          <label className="check-row"><input type="checkbox" checked={extractSocials} onChange={(event) => setExtractSocials(event.target.checked)} /> Social links</label>
          <p className="panel-note settings-note">Current extractor saves emails and phones. Forms/social links are marked for review in crawl output.</p>
        </div>
      </Panel>
      <Panel className="span-4" title="Crawl queue" meta="Live progress">
        <div className="stack-list">
          {parsedSites.map((site, index) => (
            <StatusRow
              key={site}
              label={site.replace(/^https?:\/\//, "")}
              badge={index === 0 ? "Done" : index === 1 ? "Crawling" : "Queued"}
              type={index === 0 ? "green" : index === 1 ? "blue" : "teal"}
            />
          ))}
        </div>
      </Panel>
      <Panel className="span-12" title="Extracted data" meta="Review before adding to leads">
        {results.length ? (
          <DataTable
            headers={["Website", "Email found", "Phone", "Contact page", "Confidence", "Action"]}
            rows={results}
          />
        ) : <EmptyState title="No scraped data" detail={workspaceName ? `Paste websites to scrape leads into ${workspaceName}.` : "Create or select a workspace before scraping."} />}
      </Panel>
    </div>
  );
}

function EmailVerify({ onVerified, leads, activeSegment }) {
  const [results, setResults] = useState<VerificationResult[] | null>(null);
  const [message, setMessage] = useState("");
  const workspaceName = activeSegment === "All" ? "" : activeSegment;

  useEffect(() => {
    setResults(null);
    setMessage("");
  }, [activeSegment]);

  async function runVerification() {
    if (!workspaceName) {
      setMessage("Select or create a workspace before verification.");
      return;
    }
    setMessage("Verifying emails locally...");
    try {
      const data = await apiPost("/api/verify", { workspace: workspaceName });
      setResults(data.results || []);
      setMessage(`Verified ${data.results.length} email(s).`);
      await onVerified();
    } catch (error) {
      setMessage(error.message);
    }
  }

  async function removeNonWorking() {
    const removable = (results || []).filter((row) => row.lead_id && (!row.syntax_valid || !row.domain_valid || !row.mx_found));
    if (!removable.length) {
      setMessage("No non-working emails to remove.");
      return;
    }
    setMessage(`Removing ${removable.length} non-working email(s)...`);
    try {
      for (const row of removable) {
        await apiDelete(`/api/leads/${row.lead_id}`);
      }
      setResults((current) => (current || []).filter((row) => !removable.some((bad) => bad.lead_id === row.lead_id)));
      setMessage(`Removed ${removable.length} lead(s) with non-working emails.`);
      await onVerified();
    } catch (error) {
      setMessage(error.message);
    }
  }

  const rows = results
    ? results.slice(0, 8).map((row) => [
        row.email,
        <Badge type={row.syntax_valid ? "green" : "red"}>{row.syntax_valid ? "Pass" : "Fail"}</Badge>,
        <Badge type={row.domain_valid ? "green" : "red"}>{row.domain_valid ? "Live" : "Unknown"}</Badge>,
        <Badge type={row.mx_found ? "green" : "amber"}>{row.mx_found ? "Found" : "Not found"}</Badge>,
        <Badge type={row.risk === "low" ? "green" : row.risk === "medium" ? "amber" : "red"}>{row.mailbox_status}</Badge>,
        row.risk,
      ])
    : [];

  const emailCount = leads.filter((lead) => lead.email).length;

  return (
    <div className="page-grid">
      <div className="metrics-row">
        <Metric label="Emails in workspace" value={emailCount} trend="Live" />
        <Metric label="Verified now" value={results?.length || 0} trend="Run" />
        <Metric label="Risky" value={results?.filter((row) => row.risk !== "low").length || 0} trend="Review" />
        <Metric label="Invalid removed" value={results?.filter((row) => !row.syntax_valid).length || 0} trend="Tracked" />
      </div>
      <Panel className="span-8" title="Verification results" meta="Syntax, domain, MX, SMTP">
        <div className="panel-toolbar">
          <button className="wide-action inline" onClick={runVerification}>Run verification</button>
          <button className="wide-action inline" onClick={removeNonWorking}>Remove non-working</button>
          {message && <span>{message}</span>}
        </div>
        {rows.length ? (
          <DataTable
            headers={["Email", "Syntax", "Domain", "MX", "Mailbox", "Action"]}
            rows={rows}
          />
        ) : <EmptyState title="No verification results" detail={emailCount ? "Run verification for this workspace." : "This workspace has no leads with email addresses yet."} />}
      </Panel>
      <Panel className="span-4" title="Cleaning rules" meta="Applied before campaigns">
        <div className="stack-list">
          {["Remove duplicates", "Block invalid syntax", "Flag catch-all domains", "Suppress unsubscribed contacts", "Require consent tag if set"].map((item, index) => (
            <StatusRow key={item} label={item} badge={index === 2 ? "Flag" : "On"} type={index === 2 ? "amber" : "green"} />
          ))}
        </div>
      </Panel>
      <Panel className="span-12" title="Verification trend" meta="Prepared list health">
        {results?.length ? (
          <DataTable
            headers={["Result", "Count"]}
            rows={[
              ["Working", results.filter((row) => row.syntax_valid && row.domain_valid && row.mx_found).length],
              ["Needs review", results.filter((row) => row.syntax_valid && row.domain_valid && !row.mx_found).length],
              ["Non-working", results.filter((row) => !row.syntax_valid || !row.domain_valid).length],
            ]}
          />
        ) : <EmptyState title="No verification report yet" detail="Run verification to see working, review, and non-working email counts." />}
      </Panel>
    </div>
  );
}

function CampaignBuilder({ campaigns, leads, activeSegment, segments, onChanged }) {
  const [message, setMessage] = useState("");
  const [selectedCampaignId, setSelectedCampaignId] = useState("");
  const [draft, setDraft] = useState(() => emptyCampaignDraft(activeSegment));

  useEffect(() => {
    const first = campaigns.find((campaign) => !selectedCampaignId || String(campaign.id) === selectedCampaignId) || campaigns[0];
    if (first) {
      setSelectedCampaignId(String(first.id));
      setDraft(campaignToDraft(first, activeSegment));
    } else {
      setSelectedCampaignId("");
      setDraft(emptyCampaignDraft(activeSegment));
    }
  }, [campaigns, activeSegment]);

  function selectCampaign(id) {
    const campaign = campaigns.find((item) => String(item.id) === String(id));
    setSelectedCampaignId(String(id || ""));
    setDraft(campaign ? campaignToDraft(campaign, activeSegment) : emptyCampaignDraft(activeSegment));
    setMessage("");
  }

  function updateStep(index, field, value) {
    setDraft((current) => ({
      ...current,
      steps: current.steps.map((step, stepIndex) =>
        stepIndex === index ? { ...step, [field]: field === "delay_days" ? Number(value) || 0 : value } : step
      ),
    }));
  }

  function addStep() {
    setDraft((current) => ({
      ...current,
      steps: [
        ...current.steps,
        {
          delay_days: current.steps.length === 0 ? 0 : 3,
          subject: "Following up on {{company}}",
          body: "Hi {{first_name}}, wanted to follow up with one useful idea for {{company}}.",
        },
      ],
    }));
  }

  function removeStep(index) {
    setDraft((current) => ({
      ...current,
      steps: current.steps.length > 1 ? current.steps.filter((_, stepIndex) => stepIndex !== index) : current.steps,
    }));
  }

  async function saveCampaign() {
    setMessage(selectedCampaignId ? "Saving campaign..." : "Creating campaign...");
    try {
      const payload = {
        name: draft.name,
        segment: draft.segment,
        status: draft.status,
        steps: draft.steps.map((step) => ({
          delay_days: Number(step.delay_days) || 0,
          subject: step.subject,
          body: step.body,
        })),
      };
      if (selectedCampaignId) {
        await apiPut(`/api/campaigns/${selectedCampaignId}`, payload);
      } else {
        const data = await apiPost("/api/campaigns", payload);
        setSelectedCampaignId(String(data.campaign.id));
      }
      setMessage("Campaign email details saved.");
      await onChanged();
    } catch (error) {
      setMessage(error.message);
    }
  }

  return (
    <div className="page-grid">
      <Panel className="span-4" title="Campaigns" meta="Separate sequences by lead group">
        <div className="panel-toolbar">
          <button className="wide-action inline" onClick={() => selectCampaign("")}>New campaign</button>
          {message && <span>{message}</span>}
        </div>
        <div className="stack-list">
          {campaigns.map((campaign) => (
            <button
              key={campaign.id}
              className={`campaign-row ${String(campaign.id) === selectedCampaignId ? "active" : ""}`}
              onClick={() => selectCampaign(campaign.id)}
            >
              <div>
                <b>{campaign.name}</b>
                <span>{campaign.segment || "No group"} - {campaign.steps?.length || 0} email(s)</span>
              </div>
              <Badge type={campaign.status === "active" ? "green" : "blue"}>{campaign.status}</Badge>
            </button>
          ))}
          {campaigns.length === 0 && <p className="panel-note empty-note">No campaigns yet. Create the first one.</p>}
        </div>
      </Panel>
      <Panel className="span-8" title="Campaign email details" meta="Exact copy, timing, and audience">
        <div className="field-grid one">
          <label className="field editable"><small>Campaign name</small><input value={draft.name} onChange={(event) => setDraft({ ...draft, name: event.target.value })} /></label>
          <label className="field editable">
            <small>Lead group</small>
            <select value={draft.segment} onChange={(event) => setDraft({ ...draft, segment: event.target.value })}>
              {segments.filter((segment) => segment !== "All").map((segment) => <option key={segment} value={segment}>{segment}</option>)}
            </select>
          </label>
          <label className="field editable">
            <small>Status</small>
            <select value={draft.status} onChange={(event) => setDraft({ ...draft, status: event.target.value })}>
              <option value="draft">Draft</option>
              <option value="active">Active</option>
              <option value="paused">Paused</option>
            </select>
          </label>
        </div>
        <div className="email-step-editor">
          {draft.steps.map((step, index) => (
            <article className="email-step" key={index}>
              <div className="email-step-head">
                <b>Email {index + 1}</b>
                <button className="table-action" onClick={() => removeStep(index)}>Remove</button>
              </div>
              <label><small>Delay days</small><input type="number" min="0" value={step.delay_days} onChange={(event) => updateStep(index, "delay_days", event.target.value)} /></label>
              <label><small>Subject</small><input value={step.subject} onChange={(event) => updateStep(index, "subject", event.target.value)} /></label>
              <label className="full"><small>Email body</small><textarea value={step.body} onChange={(event) => updateStep(index, "body", event.target.value)} /></label>
            </article>
          ))}
        </div>
        <div className="button-row">
          <button className="wide-action inline" onClick={addStep}>Add email</button>
          <button className="wide-action inline" onClick={saveCampaign}>{selectedCampaignId ? "Save campaign" : "Create campaign"}</button>
        </div>
      </Panel>
      <Panel className="span-12" title="Campaign audience" meta="Real leads currently available">
        <DataTable
          headers={["Company", "Email", "Group", "Source", "Status", "Ready"]}
          rows={leads.map((lead) => [
            lead.company,
            lead.email,
            lead.segment || "Ungrouped",
            lead.source,
            <Badge type={lead.status === "Verified" ? "green" : "blue"}>{lead.status}</Badge>,
            <Badge type={lead.email ? "green" : "amber"}>{lead.email ? "Ready" : "Needs email"}</Badge>,
          ])}
        />
      </Panel>
    </div>
  );
}

function emptyCampaignDraft(activeSegment = "All") {
  const segment = activeSegment === "All" ? "General" : activeSegment;
  return {
    name: `${segment} outreach`,
    segment,
    status: "draft",
    steps: [
      {
        delay_days: 0,
        subject: "Quick idea for {{company}}",
        body: "Hi {{first_name}}, I found {{company}} and wanted to share a specific idea for your team.",
      },
      {
        delay_days: 3,
        subject: "Following up on {{company}}",
        body: "Wanted to follow up in case this is useful. Happy to send a short breakdown.",
      },
    ],
  };
}

function campaignToDraft(campaign, activeSegment) {
  return {
    name: campaign.name || `${activeSegment === "All" ? "General" : activeSegment} outreach`,
    segment: campaign.segment || (activeSegment === "All" ? "General" : activeSegment),
    status: campaign.status || "draft",
    steps: campaign.steps?.length
      ? campaign.steps.map((step) => ({
          delay_days: step.delay_days || 0,
          subject: step.subject || "",
          body: step.body || "",
        }))
      : emptyCampaignDraft(activeSegment).steps,
  };
}

function SendingOutbox({ outbox, campaigns, leads, activeSegment, onChanged }) {
  const [message, setMessage] = useState("");
  const [selectedCampaignId, setSelectedCampaignId] = useState("");
  const [selectedStepOrder, setSelectedStepOrder] = useState(1);
  const [batchSize, setBatchSize] = useState(10);
  const [progress, setProgress] = useState(null);
  const queued = outbox.filter((item) => item.status === "queued").length;
  const sent = outbox.filter((item) => item.status === "sent").length;
  const failed = outbox.filter((item) => item.status === "failed").length;
  const verifiedLeads = leads.filter((item) => item.status === "Verified" && item.email);
  const selectedCampaign = campaigns.find((campaign) => String(campaign.id) === selectedCampaignId) || campaigns[0];

  useEffect(() => {
    if (!selectedCampaignId && campaigns[0]?.id) setSelectedCampaignId(String(campaigns[0].id));
  }, [campaigns, selectedCampaignId]);

  useEffect(() => {
    refreshProgress();
  }, [selectedCampaignId, activeSegment, outbox.length]);

  async function refreshProgress() {
    if (!selectedCampaignId) return;
    try {
      const params = new URLSearchParams({ campaign_id: selectedCampaignId });
      if (activeSegment !== "All") params.set("workspace", activeSegment);
      const data = await apiGet(`/api/outbox/progress?${params.toString()}`);
      setProgress(data.progress);
    } catch {
      setProgress(null);
    }
  }

  async function queueVerifiedCampaign() {
    if (!selectedCampaign) {
      setMessage("Create or select a campaign first.");
      return;
    }
    if (activeSegment === "All") {
      setMessage("Select one workspace before sending a campaign.");
      return;
    }
    if (!verifiedLeads.length) {
      setMessage("No verified leads with email addresses are available in this workspace.");
      return;
    }
    setMessage("Queueing verified leads...");
    try {
      const data = await apiPost("/api/outbox/queue-campaign", {
        campaign_id: String(selectedCampaign.id),
        step_order: selectedStepOrder,
        workspace: activeSegment,
      });
      setProgress(data.progress);
      setMessage(`Queued ${data.queued} new email(s).`);
      await onChanged();
    } catch (error) {
      setMessage(error.message);
    }
  }

  async function sendBatch() {
    if (!selectedCampaign) {
      setMessage("Select a campaign first.");
      return;
    }
    setMessage(`Sending up to ${batchSize} queued email(s)...`);
    try {
      const data = await apiPost("/api/outbox/send-batch", {
        campaign_id: String(selectedCampaign.id),
        workspace: activeSegment === "All" ? undefined : activeSegment,
        limit: batchSize,
      });
      setProgress(data.progress);
      setMessage(`Sent ${data.sent.length}; failed ${data.failed.length}.`);
      await onChanged();
    } catch (error) {
      setMessage(error.message);
      await onChanged();
    }
  }

  async function sendNow(id) {
    setMessage("Sending with configured SMTP...");
    try {
      await apiPost("/api/outbox/send", { outbox_id: String(id), async: false });
      setMessage("Email sent and marked sent.");
      await onChanged();
    } catch (error) {
      setMessage(`${error.message} The row was marked failed if SMTP rejected it.`);
      await onChanged();
    }
  }

  return (
    <div className="page-grid">
      <div className="metrics-row">
        <Metric label="Queued" value={queued} trend="DB" />
        <Metric label="Sent" value={sent} trend="SMTP" />
        <Metric label="Failed" value={failed} trend="Tracked" />
        <Metric label="Total rows" value={outbox.length} trend="Live" />
      </div>
      <Panel className="span-8" title="Sending queue" meta="Batch delivery schedule">
        <div className="panel-toolbar wrap">
          <label className="compact-control">
            <span>Campaign</span>
            <select value={selectedCampaignId} onChange={(event) => setSelectedCampaignId(event.target.value)}>
              {campaigns.map((campaign) => <option key={campaign.id} value={campaign.id}>{campaign.name}</option>)}
            </select>
          </label>
          <label className="compact-control">
            <span>Email step</span>
            <select value={selectedStepOrder} onChange={(event) => setSelectedStepOrder(Number(event.target.value) || 1)}>
              {(selectedCampaign?.steps?.length ? selectedCampaign.steps : [{ step_order: 1, subject: "Email 1" }]).map((step, index) => (
                <option key={index} value={step.step_order || index + 1}>{step.step_order || index + 1}. {step.subject}</option>
              ))}
            </select>
          </label>
          <label className="compact-control">
            <span>Batch size</span>
            <input type="number" min="1" max="100" value={batchSize} onChange={(event) => setBatchSize(Number(event.target.value) || 1)} />
          </label>
          <button className="wide-action inline" onClick={queueVerifiedCampaign}>Queue verified leads</button>
          <button className="wide-action inline" onClick={sendBatch}>{queued ? "Continue / send next batch" : "Send next batch"}</button>
          {message && <span>{message}</span>}
        </div>
        <div className="batch-progress">
          <b>{selectedCampaign?.name || "No campaign selected"}</b>
          <span>{verifiedLeads.length} verified lead(s) in {activeSegment === "All" ? "all workspaces" : activeSegment}</span>
          <div className="progress-meter">
            <i style={{ width: `${percentNumber(progress?.sent || sent, progress?.total || outbox.length)}%` }} />
          </div>
          <small>{progress?.sent ?? sent} sent / {progress?.queued ?? queued} queued / {progress?.failed ?? failed} failed / {progress?.total ?? outbox.length} total</small>
        </div>
        <DataTable
          headers={["Recipient", "Subject", "Scheduled", "Status", "Action"]}
          rows={outbox.map((item) => [
            item.recipient_email,
            item.subject,
            item.scheduled_at ? formatDate(item.scheduled_at) : "Now",
            <Badge type={item.status === "sent" ? "green" : item.status === "failed" ? "red" : "blue"}>{item.status}</Badge>,
            item.status === "queued" ? <button className="table-action" onClick={() => sendNow(item.id)}>Send now</button> : item.error || "Done",
          ])}
        />
      </Panel>
      <Panel className="span-4" title="Batch rules" meta="Applied by the sender">
        <div className="stack-list">
          <StatusRow label="Audience" badge="Verified only" type="green" />
          <StatusRow label="Campaign" badge={selectedCampaign ? "Selected" : "Missing"} type={selectedCampaign ? "green" : "red"} />
          <StatusRow label="Batch size" badge={batchSize} type="blue" />
          <StatusRow label="Resume" badge={queued ? "Available" : "None"} type={queued ? "teal" : "amber"} />
          <StatusRow label="Workspace" badge={activeSegment === "All" ? "Select one" : activeSegment} type={activeSegment === "All" ? "amber" : "green"} />
        </div>
      </Panel>
      <Panel className="span-12" title="Send pacing" meta="Today by hour">
        <EmptyState title="Batch state is persisted" detail="Queued, sent, and failed rows stay in the database. If the page refreshes, select the same campaign and click Continue to resume queued emails." />
      </Panel>
    </div>
  );
}

function InboxReplies({ messages, outbox, leads, onChanged }) {
  const [message, setMessage] = useState("");
  const [selectedId, setSelectedId] = useState("");
  const selected = messages.find((item) => String(item.id) === selectedId) || messages[0];
  const [reply, setReply] = useState("");
  const [subject, setSubject] = useState("");

  useEffect(() => {
    if (!selected) return;
    setSelectedId(String(selected.id));
    setSubject(selected.subject?.startsWith("Re:") ? selected.subject : `Re: ${selected.subject || "Your reply"}`);
    setReply("");
  }, [selected?.id]);

  const outboundThread = selected
    ? outbox.filter((item) => item.recipient_email === selected.sender_email).sort((a, b) => new Date(a.created_at || 0).getTime() - new Date(b.created_at || 0).getTime())
    : [];
  const thread = selected
    ? [
        { direction: "in", body: selected.body, subject: selected.subject, created_at: selected.created_at },
        ...outboundThread.map((item) => ({ direction: "out", body: item.body, subject: item.subject, created_at: item.created_at, status: item.status })),
      ].sort((a, b) => new Date(a.created_at || 0).getTime() - new Date(b.created_at || 0).getTime())
    : [];

  async function syncMailbox() {
    setMessage("Syncing mailbox...");
    try {
      const data = await apiPost("/api/inbox/sync", { limit: 50 });
      setMessage(`Synced ${data.sync.scanned} email(s), imported ${data.sync.imported}.`);
      await onChanged();
    } catch (error) {
      setMessage(error.message);
    }
  }

  async function sendAdminReply() {
    if (!selected) {
      setMessage("Select a conversation first.");
      return;
    }
    if (!reply.trim()) {
      setMessage("Write a reply before sending.");
      return;
    }
    setMessage("Sending reply...");
    try {
      const queued = await apiPost("/api/outbox/queue", {
        lead_id: selected.lead_id ? String(selected.lead_id) : undefined,
        to: selected.sender_email,
        subject,
        body: reply,
      });
      await apiPost("/api/outbox/send", { outbox_id: String(queued.outbox_id), async: false });
      setMessage("Reply sent.");
      setReply("");
      await onChanged();
    } catch (error) {
      setMessage(error.message);
    }
  }

  return (
    <div className="page-grid">
      <Panel className="span-3" title="Reply queue" meta="Highest intent first">
        <button className="wide-action" onClick={syncMailbox}>Sync mailbox</button>
        {message && <p className="panel-note">{message}</p>}
        <div className="stack-list">
          {messages.length ? messages.map((item, index) => {
            const person = `${item.first_name || ""} ${item.last_name || ""}`.trim() || item.sender_email;
            return (
            <button className={`reply-row ${selected?.id === item.id ? "active" : ""}`} key={item.id || index} onClick={() => setSelectedId(String(item.id))}>
              <div className="avatar">{person[0]}</div>
              <div>
                <b>{person}</b>
                <span>{item.segment || "Ungrouped"} - {item.intent || "open"}</span>
              </div>
              <Badge type={item.intent === "positive" ? "green" : "blue"}>{item.intent === "positive" ? "Hot" : "Open"}</Badge>
            </button>
            );
          }) : <EmptyState title="No replies" detail="Sync the mailbox to import replies from your email account." />}
        </div>
      </Panel>
      <Panel className="span-6 thread-panel" title={selected ? `${selected.sender_email}` : "No replies yet"} meta={selected?.intent || "Waiting"}>
        <div className="thread-scroll">
          {thread.length ? thread.map((item, index) => (
            <div className={`message ${item.direction === "out" ? "mine" : ""}`} key={index}>
              <small>{item.subject}{item.status ? ` - ${item.status}` : ""}</small>
              <p>{item.body || "No message body."}</p>
            </div>
          )) : <div className="message">Incoming replies will appear here once they are imported or received.</div>}
        </div>
        <div className="composer">
          <input value={subject} onChange={(event) => setSubject(event.target.value)} placeholder="Subject" />
          <textarea value={reply} onChange={(event) => setReply(event.target.value)} placeholder="Write an admin reply..." />
          <button className="wide-action inline" onClick={sendAdminReply}>Send reply</button>
        </div>
      </Panel>
      <Panel className="span-3" title="Contact context" meta="Synced to lead record">
        <div className="field-grid one">
          <Field label="Company" value={selected?.company || "Unknown"} />
          <Field label="Lead score" value={selected?.score ? `${selected.score} / 100` : "Not scored"} />
          <Field label="Source" value={selected?.source || "Inbox"} />
          <Field label="Next action" value={selected?.intent === "positive" ? "Book discovery call" : "Follow up"} />
        </div>
      </Panel>
      <Panel className="span-12" title="Reply intent" meta="Conversation classification">
        {messages.length ? (
          <DataTable
            headers={["Intent", "Replies"]}
            rows={intentSummaryRows(messages)}
          />
        ) : <EmptyState title="No reply intent data" detail="Sync the mailbox to classify replies by intent." />}
      </Panel>
    </div>
  );
}

function ReportsAnalytics({ metrics, leads, activeSegment }) {
  const emailSent = formatNumber(metrics?.emails_sent ?? 0);
  const openRate = `${metrics?.open_rate ?? 0}%`;
  const replyRate = `${metrics?.reply_rate ?? 0}%`;
  const clickRate = `${metrics?.click_rate ?? 0}%`;
  const bounceRate = `${metrics?.bounce_rate ?? 0}%`;
  const channelRows = sourceSummaryRows(leads);
  return (
    <div className="page-grid">
      <div className="metrics-row five">
        <SleekMetric label="Emails sent" value={emailSent} color="violet" />
        <SleekMetric label="Open rate" value={openRate} color="teal" />
        <SleekMetric label="Reply rate" value={replyRate} color="blue" />
        <SleekMetric label="Click rate" value={clickRate} color="pink" />
        <SleekMetric label="Bounce rate" value={bounceRate} color="amber" />
      </div>
      <Panel className="span-8" title="Email performance trend" meta="Sent, opens, replies, clicks, bounces">
        {(metrics?.emails_sent || metrics?.queued) ? (
          <DataTable
            headers={["Metric", "Value"]}
            rows={[
              ["Sent", metrics?.emails_sent || 0],
              ["Queued", metrics?.queued || 0],
              ["Reply rate", `${metrics?.reply_rate || 0}%`],
              ["Open tracking", "Unavailable"],
              ["Click tracking", "Unavailable"],
              ["Bounce tracking", "Unavailable"],
            ]}
          />
        ) : <EmptyState title="No email activity" detail={`${activeSegment === "All" ? "No emails have been sent yet." : `${activeSegment} has no email sends yet.`}`} />}
      </Panel>
      <Panel className="span-4" title="Channel mix" meta="Source quality">
        {channelRows.length ? (
          <DataTable
            headers={["Source", "Leads", "Verified", "Ready"]}
            rows={channelRows}
          />
        ) : <EmptyState title="No channel mix" detail="This workspace has no lead sources yet." />}
      </Panel>
      <Panel className="span-5" title="Engagement summary" meta="Replies and queue health">
        {(metrics?.emails_sent || metrics?.queued || metrics?.reply_rate) ? (
          <div className="stack-list">
            <StatusRow label="Emails sent" badge={metrics?.emails_sent || 0} type="blue" />
            <StatusRow label="Queued emails" badge={metrics?.queued || 0} type={metrics?.queued ? "teal" : "amber"} />
            <StatusRow label="Reply rate" badge={`${metrics?.reply_rate || 0}%`} type={metrics?.reply_rate ? "green" : "blue"} />
          </div>
        ) : <EmptyState title="No engagement data" detail={`${activeSegment === "All" ? "No emails have been sent yet." : `${activeSegment} has no email sends yet.`}`} />}
      </Panel>
      <Panel className="span-7" title="Campaign results" meta="Exportable report">
        {leads.length ? (
          <DataTable
            headers={["Workspace", "Leads", "Verified", "Sent", "Replies", "Status"]}
            rows={[[
              activeSegment === "All" ? "All groups" : activeSegment,
              metrics?.total_leads || 0,
              metrics?.verified_leads || 0,
              metrics?.emails_sent || 0,
              metrics?.reply_rate ? `${metrics.reply_rate}%` : "0%",
              <Badge type={(metrics?.total_leads || 0) > 0 ? "blue" : "amber"}>{(metrics?.total_leads || 0) > 0 ? "Active" : "Empty"}</Badge>,
            ]]}
          />
        ) : <EmptyState title="No report data" detail={`${activeSegment === "All" ? "No leads are available." : `${activeSegment} is empty.`}`} />}
      </Panel>
    </div>
  );
}

function SettingsPage() {
  const [settings, setSettings] = useState({
    smtp_host: "",
    smtp_port: "587",
    smtp_username: "",
    smtp_from_email: "",
    imap_host: "",
    imap_port: "993",
    imap_user: "",
    daily_send_limit: "200",
  });
  const [message, setMessage] = useState("");

  useEffect(() => {
    apiGet("/api/settings")
      .then((data) => setSettings((current) => ({ ...current, ...(data.settings || {}) })))
      .catch(() => {});
  }, []);

  useEffect(() => {
    const listener = () => saveSettings();
    window.addEventListener("leadgen:save-settings", listener);
    return () => window.removeEventListener("leadgen:save-settings", listener);
  }, [settings]);

  async function saveSettings() {
    setMessage("Saving...");
    try {
      await apiPut("/api/settings", settings);
      setMessage("Settings saved to PostgreSQL.");
    } catch (error) {
      setMessage(error.message);
    }
  }

  return (
    <div className="page-grid">
      <Panel className="span-6" title="Mail connection status" meta="Saved sender and inbox settings">
        <div className="stack-list">
          <StatusRow label="SMTP host" badge={settings.smtp_host || "Missing"} type={settings.smtp_host ? "green" : "red"} />
          <StatusRow label="SMTP port" badge={settings.smtp_port || "Missing"} type={settings.smtp_port ? "green" : "red"} />
          <StatusRow label="SMTP user" badge={settings.smtp_username || settings.smtp_user || "Missing"} type={(settings.smtp_username || settings.smtp_user) ? "green" : "red"} />
          <StatusRow label="From email" badge={settings.smtp_from_email || settings.smtp_from || "Missing"} type={(settings.smtp_from_email || settings.smtp_from) ? "green" : "red"} />
          <StatusRow label="IMAP host" badge={settings.imap_host || "Uses SMTP host"} type="blue" />
          <StatusRow label="IMAP user" badge={settings.imap_user || settings.smtp_username || settings.smtp_user || "Missing"} type={(settings.imap_user || settings.smtp_username || settings.smtp_user) ? "green" : "red"} />
        </div>
      </Panel>
      <Panel className="span-6" title="Email settings" meta="SMTP and inbox sync">
        <div className="field-grid one">
          <label className="field editable"><small>SMTP host</small><input value={settings.smtp_host || ""} onChange={(event) => setSettings({ ...settings, smtp_host: event.target.value })} placeholder="mail.yourdomain.com" /></label>
          <label className="field editable"><small>SMTP port</small><input value={settings.smtp_port || ""} onChange={(event) => setSettings({ ...settings, smtp_port: event.target.value })} /></label>
          <label className="field editable"><small>SMTP username</small><input value={settings.smtp_username || ""} onChange={(event) => setSettings({ ...settings, smtp_username: event.target.value })} placeholder="you@yourdomain.com" /></label>
          <label className="field editable"><small>From email</small><input value={settings.smtp_from_email || ""} onChange={(event) => setSettings({ ...settings, smtp_from_email: event.target.value })} placeholder="you@yourdomain.com" /></label>
          <label className="field editable"><small>IMAP host</small><input value={settings.imap_host || ""} onChange={(event) => setSettings({ ...settings, imap_host: event.target.value })} placeholder="mail.yourdomain.com" /></label>
          <label className="field editable"><small>IMAP port</small><input value={settings.imap_port || ""} onChange={(event) => setSettings({ ...settings, imap_port: event.target.value })} /></label>
          <label className="field editable"><small>IMAP username</small><input value={settings.imap_user || ""} onChange={(event) => setSettings({ ...settings, imap_user: event.target.value })} placeholder="you@yourdomain.com" /></label>
          <button className="wide-action" onClick={saveSettings}>Save local settings</button>
          {message && <p className="panel-note">{message}</p>}
        </div>
      </Panel>
      <Panel className="span-6" title="Workspace controls" meta="Current app capabilities">
        <div className="stack-list">
          <StatusRow label="Workspaces" badge="Admin-created" type="green" />
          <StatusRow label="Lead isolation" badge="Enabled" type="green" />
          <StatusRow label="Verified-only sends" badge="Enabled" type="green" />
          <StatusRow label="Reply sync" badge="IMAP" type="blue" />
        </div>
      </Panel>
    </div>
  );
}

function AnalyticsPreview() {
  return (
    <div className="auth-preview">
      <div className="stack-list">
        <StatusRow label="Import and segment leads" badge="Ready" type="green" />
        <StatusRow label="Verify emails before sending" badge="Ready" type="blue" />
        <StatusRow label="Sync replies from mailbox" badge="Ready" type="teal" />
      </div>
    </div>
  );
}

function Panel({ title, meta, className = "", children }) {
  return (
    <section className={`panel ${className}`}>
      <div className="panel-head">
        <h2>{title}</h2>
        <span>{meta}</span>
      </div>
      {children}
    </section>
  );
}

function Metric({ label, value, trend }) {
  return (
    <article className="metric-card">
      <small>{label}</small>
      <strong>{value}</strong>
      <span>{trend}</span>
    </article>
  );
}

function SleekMetric({ label, value, color }) {
  return (
    <article className={`sleek-card ${color}`}>
      <small>{label}</small>
      <strong>{value}</strong>
      <Sparkline />
    </article>
  );
}

function Field({ label, value }) {
  return (
    <div className="field">
      <small>{label}</small>
      <b>{value}</b>
    </div>
  );
}

function Badge({ type = "teal", children }) {
  return <span className={`badge ${type}`}>{children}</span>;
}

function StatusRow({ label, badge, type }) {
  return (
    <div className="status-row">
      <b>{label}</b>
      <Badge type={type}>{badge}</Badge>
    </div>
  );
}

function DataTable({ headers, rows }) {
  const [expanded, setExpanded] = useState(false);
  const [page, setPage] = useState(0);
  const pageSize = 10;
  const summarySize = 5;
  const paginated = expanded && rows.length > pageSize;
  const totalPages = Math.max(1, Math.ceil(rows.length / pageSize));
  const visibleRows = expanded
    ? rows.slice(page * pageSize, page * pageSize + pageSize)
    : rows.slice(0, summarySize);

  useEffect(() => {
    if (page >= totalPages) setPage(0);
  }, [rows.length, totalPages, page]);

  return (
    <div className="table-shell">
      <table className="data-table">
        <thead>
          <tr>{headers.map((header) => <th key={header}>{header}</th>)}</tr>
        </thead>
        <tbody>
          {visibleRows.map((row, index) => (
            <tr key={index}>
              {row.map((cell, cellIndex) => <td key={cellIndex}>{cell}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
      {rows.length > summarySize && (
        <div className="table-footer">
          <span>
            {expanded
              ? `Showing ${page * pageSize + 1}-${Math.min(rows.length, page * pageSize + pageSize)} of ${rows.length}`
              : `Showing summary ${visibleRows.length} of ${rows.length}`}
          </span>
          <div>
            {!expanded ? (
              <button onClick={() => setExpanded(true)}>View all</button>
            ) : (
              <>
                <button disabled={page === 0} onClick={() => setPage((current) => Math.max(0, current - 1))}>Previous</button>
                <button disabled={!paginated || page >= totalPages - 1} onClick={() => setPage((current) => Math.min(totalPages - 1, current + 1))}>Next</button>
                <button onClick={() => { setExpanded(false); setPage(0); }}>Summary</button>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function EmptyState({ title, detail }) {
  return (
    <div className="empty-state">
      <b>{title}</b>
      <span>{detail}</span>
    </div>
  );
}

function Sparkline() {
  return (
    <svg className="sparkline" viewBox="0 0 120 34" aria-hidden="true">
      <path d="M0 24 C18 9 25 30 42 16 S72 8 86 18 106 25 120 9" />
    </svg>
  );
}

function AreaChart() {
  return (
    <div className="area-chart">
      <svg viewBox="0 0 900 260" preserveAspectRatio="none" aria-hidden="true">
        <defs>
          <linearGradient id="areaGradient" x1="0" y1="0" x2="0" y2="1">
            <stop stopColor="#8b6cff" stopOpacity=".34" />
            <stop offset="1" stopColor="#8b6cff" stopOpacity="0" />
          </linearGradient>
        </defs>
        <path
          d="M0 210 C80 155 120 165 190 120 C260 78 330 158 405 92 C480 28 575 118 642 86 C720 50 780 126 900 62 V260 H0 Z"
          fill="url(#areaGradient)"
        />
        <path
          d="M0 210 C80 155 120 165 190 120 C260 78 330 158 405 92 C480 28 575 118 642 86 C720 50 780 126 900 62"
          fill="none"
          stroke="#7357c8"
          strokeWidth="5"
          strokeLinecap="round"
        />
      </svg>
    </div>
  );
}

function EmailPerformanceChart() {
  return (
    <div className="recharts-panel">
      <ResponsiveContainer width="100%" height="100%">
        <RechartsAreaChart data={emailPerformanceData} margin={{ top: 22, right: 24, left: 0, bottom: 8 }}>
          <defs>
            <linearGradient id="sentGradient" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#7357c8" stopOpacity={0.32} />
              <stop offset="95%" stopColor="#7357c8" stopOpacity={0} />
            </linearGradient>
            <linearGradient id="opensGradient" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#0f9f8f" stopOpacity={0.28} />
              <stop offset="95%" stopColor="#0f9f8f" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid stroke="#e4eaf1" vertical={false} />
          <XAxis dataKey="day" axisLine={false} tickLine={false} tick={{ fill: "#667589", fontSize: 12, fontWeight: 700 }} />
          <YAxis axisLine={false} tickLine={false} tick={{ fill: "#667589", fontSize: 12, fontWeight: 700 }} />
          <Tooltip contentStyle={{ borderRadius: 12, border: "1px solid #dce4ec", boxShadow: "0 14px 30px rgba(22,34,51,.12)" }} />
          <Area type="monotone" dataKey="sent" stroke="#7357c8" strokeWidth={3} fill="url(#sentGradient)" />
          <Area type="monotone" dataKey="opens" stroke="#0f9f8f" strokeWidth={3} fill="url(#opensGradient)" />
          <Area type="monotone" dataKey="replies" stroke="#3267d6" strokeWidth={2} fill="transparent" />
          <Area type="monotone" dataKey="clicks" stroke="#d957a8" strokeWidth={2} fill="transparent" />
          <Area type="monotone" dataKey="bounces" stroke="#d7931f" strokeWidth={2} fill="transparent" />
        </RechartsAreaChart>
      </ResponsiveContainer>
    </div>
  );
}

function Radial({ value, color }) {
  return (
    <div className="radial-card">
      <div className={`radial ${color}`} style={{ "--value": Number.parseInt(value, 10) } as React.CSSProperties}>
        <span>{value}</span>
      </div>
    </div>
  );
}

function Heatmap() {
  return (
    <div className="heatmap">
      {Array.from({ length: 48 }).map((_, index) => (
        <span key={index} className={`heat-${(index % 5) + 1}`} />
      ))}
    </div>
  );
}

function ModernBars() {
  return (
    <div className="modern-bars">
      {[44, 69, 52, 82, 61, 90, 76, 58, 42].map((height, index) => (
        <span key={index} style={{ height: `${height}%` }} />
      ))}
    </div>
  );
}

function pageSubtitle(id) {
  return {
    dashboard: "System overview",
    workspaces: "Manage lead groups",
    leads: "All contacts",
    import: "CSV and JSON upload",
    scraper: "Crawl a site list",
    verify: "Clean lead lists",
    campaign: "Sequences and copy",
    outbox: "Delivery queue",
    inbox: "Conversations",
    reports: "Campaign results",
    settings: "Platform setup",
  }[id];
}

function primaryAction(id) {
  return {
    dashboard: "Open leads",
    workspaces: null,
    leads: "Add lead",
    import: null,
    scraper: null,
    verify: null,
    campaign: null,
    outbox: null,
    inbox: null,
    reports: "Export report",
    settings: "Save settings",
  }[id];
}

function formatNumber(value) {
  return new Intl.NumberFormat("en-US").format(value);
}

function percent(value, total) {
  if (!total) return "0%";
  return `${Math.round((Number(value || 0) / Number(total || 0)) * 100)}%`;
}

function percentNumber(value, total) {
  if (!total) return 0;
  return Math.min(100, Math.max(0, Math.round((Number(value || 0) / Number(total || 0)) * 100)));
}

function sourceSummaryRows(leads) {
  const sources = [...new Set(leads.map((lead) => lead.source || "Unknown"))];
  return sources.map((source) => {
    const rows = leads.filter((lead) => (lead.source || "Unknown") === source);
    const verified = rows.filter((lead) => lead.status === "Verified").length;
    const ready = rows.filter((lead) => lead.email).length;
    return [
      source,
      rows.length,
      verified,
      <Badge type={ready ? "green" : "amber"}>{ready}</Badge>,
    ];
  });
}

function intentSummaryRows(messages) {
  const intents = [...new Set(messages.map((message) => message.intent || "open"))];
  return intents.map((intent) => [
    intent,
    messages.filter((message) => (message.intent || "open") === intent).length,
  ]);
}

function formatDate(value) {
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(value));
}

function toClientLeads(rows) {
  return rows.map((row) => ({
    id: row.id,
    firstName: row.first_name || "",
    lastName: row.last_name || "",
    email: row.email || "",
    company: row.company || "",
    website: row.website || "",
    source: row.source || "Manual",
    status: row.status || "New",
    segment: row.segment || "",
    score: row.score || 70,
  }));
}

function filterBySearch(rows, search, fields) {
  const term = search.trim().toLowerCase();
  if (!term) return rows;
  return rows.filter((row) => fields.some((field) => {
    const value = row?.[field];
    if (value === null || value === undefined) return false;
    return String(value).toLowerCase().includes(term);
  }));
}

function workspaceNames(workspaces) {
  return ["All", ...workspaces.map((workspace) => workspace.name)];
}

function previewFileRows(fileName, text) {
  if (fileName.toLowerCase().endsWith(".json")) {
    try {
      const parsed = JSON.parse(text || "[]");
      const rows = Array.isArray(parsed) ? parsed : parsed.leads || parsed.contacts || [parsed];
      return rows.slice(0, 8).map((row) => [
        row.first_name || row.firstName || "",
        row.last_name || row.lastName || "",
        row.email || "",
        row.company || row.business || "",
        row.website || row.domain || "",
        row.email ? "Ready" : "Needs email",
      ]);
    } catch {
      return [["", "", "", "Invalid JSON", "", "Needs review"]];
    }
  }

  const lines = text.split(/\r?\n/).filter(Boolean);
  const headers = (lines.shift() || "").split(",").map((item) => item.trim().toLowerCase());
  return lines.slice(0, 8).map((line) => {
    const values = line.split(",").map((item) => item.trim());
    const row = Object.fromEntries(headers.map((header, index) => [header, values[index] || ""]));
    return [
      row.first_name || row.firstname || "",
      row.last_name || row.lastname || "",
      row.email || "",
      row.company || row.business || "",
      row.website || row.domain || "",
      row.email ? "Ready" : "Needs email",
    ];
  });
}

export default App;
