import React,{useEffect,useState}from"react";
import{Routes,Route,Link,Navigate}from"react-router-dom";
import{supabase}from"./lib/supabase";
import{makeMembershipPdf,downloadReceipt as downloadOfficialReceipt,createOfficialReceiptBlob,createGuruSwamyPdfBlob,createFinancialReportBlob,downloadBlob}from"./lib/pdf";
import * as XLSX from "xlsx";

const blank={full_name:"",ic_passport:"",place_of_birth:"",residential_address:"",mobile_no:"",email:"",profession:"",office_address:"",office_phone:"",position:"",origin_gurusamy:"",current_gurusamy:"",society_name:"",declaration_accepted:false,signature_name:"",signature_date:new Date().toISOString().slice(0,10),reason_changing_gurusamy:"",yatra_years:"",periya_pathai_yatras:"",pamba_yatras:"",makara_jyothi_darshans:""};
const fields=[["full_name","01 Full Name / Nama Penuh","text",true],["ic_passport","02 IC / Passport No. / No. KP / Pasport","text",true],["place_of_birth","03 Place of Birth / Tempat Lahir"],["residential_address","04 Residential Address / Alamat Kediaman","textarea",true],["mobile_no","05 Mobile No. / No. Telefon","tel",true],["email","06 Email Address / Alamat E-mel","email",true],["profession","07 Profession / Pekerjaan"],["office_address","08 Office Address / Alamat Pejabat","textarea"],["office_phone","09 Office Phone / No. Telefon Pejabat","tel"],["position","10 Position / Jawatan"],["origin_gurusamy","11 Origin Gurusamy / Guru Swami Asal"],["current_gurusamy","12 Current Gurusamy / Guru Swami Semasa"],["society_name","13 Name of Society / Nama Pertubuhan"],["reason_changing_gurusamy","14 Reason for Changing Gurusamy / Sebab Pertukaran Gurusamy","textarea"],["yatra_years","15 Years of Sabarimala Yatra / Bilangan Tahun Menjalani Yatra Sabarimala"],["periya_pathai_yatras","16 Periya Pathai Yatras / Bilangan Yatra Laluan Periya Pathai"],["pamba_yatras","17 Pamba to Sannidhanam Yatras / Bilangan Yatra dari Pamba ke Sannidhanam"],["makara_jyothi_darshans","18 Makara Jyothi Darshans Witnessed / Bilangan Kali Menyaksikan Makara Jyothi"]];
const dateFmt=d=>d?new Date(d+"T00:00:00").toLocaleDateString("en-MY",{day:"numeric",month:"short",year:"numeric"}):"Date to be announced";
const PROOF_BUCKET = "sasta-payment-proofs";
const MAX_PROOF_BYTES = 5 * 1024 * 1024;
const proofTypes = ["application/pdf", "image/jpeg", "image/png", "image/webp"];

async function uploadProof(file, userId) {
  if (!file) return null;
  if (!proofTypes.includes(file.type)) throw new Error("Please upload a PDF, JPG, PNG or WEBP file.");
  if (file.size > MAX_PROOF_BYTES) throw new Error("The attachment must not exceed 5 MB.");
  const cleanName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
  const path = `${userId}/${Date.now()}-${cleanName}`;
  const { error } = await supabase.storage.from(PROOF_BUCKET).upload(path, file, {
    cacheControl: "3600", upsert: false, contentType: file.type
  });
  if (error) throw error;
  return path;
}

async function signedProofUrl(path) {
  if (!path) return null;
  const { data, error } = await supabase.storage.from(PROOF_BUCKET).createSignedUrl(path, 3600);
  if (error) throw error;
  return data?.signedUrl || null;
}

function localDateString() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
}

async function nextReceiptNumber(type) {
  const { data, error } = await supabase.rpc("next_sasta_receipt_number", {
    p_type: type,
    p_for_date: localDateString()
  });
  if (error) throw error;
  return data;
}

async function blobAsBase64(blob) {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let binary = "";
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

async function emailDonationReceipt(record) {
  if (!record.donor_email) throw new Error("The donor email address is missing.");
  if (!record.receipt_no) throw new Error("Approve the donation and issue a receipt before emailing it.");
  const pdfBlob = await createOfficialReceiptBlob(record, "donation");
  const pdfBase64 = await blobAsBase64(pdfBlob);
  const { data, error } = await supabase.functions.invoke("send-sasta-donation-receipt", {
    body: {
      recipientEmail: record.donor_email,
      donorName: record.donor_name,
      receiptNo: record.receipt_no,
      amount: Number(record.amount),
      purpose: record.purpose,
      paymentMethod: record.payment_method,
      referenceNo: record.reference_no,
      receiptDate: record.approved_at || record.created_at,
      pdfBase64
    }
  });
  if (error) throw error;
  if (data?.error) throw new Error(data.error);
  return data;
}

async function callSuperAdminApi(path, body) {
  const { data: { session } } = await supabase.auth.getSession();
  if (!session?.access_token) throw new Error("Your session has expired. Please sign in again.");
  const response = await fetch(path, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${session.access_token}` },
    body: JSON.stringify(body)
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(result.error || "The administrator action could not be completed.");
  return result;
}

function App(){const[user,setUser]=useState(null),[profile,setProfile]=useState(null),[loading,setLoading]=useState(true);useEffect(()=>{if(!supabase){setLoading(false);return;}supabase.auth.getSession().then(({data})=>setUser(data.session?.user||null));const{data:{subscription}}=supabase.auth.onAuthStateChange((_,s)=>setUser(s?.user||null));return()=>subscription.unsubscribe();},[]);useEffect(()=>{(async()=>{if(user){const{data}=await supabase.from("profiles").select("*").eq("id",user.id).maybeSingle();setProfile(data);}else setProfile(null);setLoading(false);})();},[user]);if(loading)return <main className="center">Loading SASTA portal…</main>;if(!supabase)return <main className="center"><h2>Supabase setup required</h2><p>Configure VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.</p></main>;return <><header className="top"><Link className="brand" to="/"><img className="brand-logo" src="/sasta-logo.jpeg" alt="SASTA official emblem"/><div className="brand-copy"><b>SASTA</b><small>SABARIMALAI AYYAPPAN SEVAI<br/>THONDARGAL AMAIPPU MALAYSIA</small></div></Link>{user&&<nav><Link to="/">Home</Link><Link to="/poojai">Poojai & Events</Link><Link to="/announcements">Announcements</Link><Link to="/guruswamy">Guru Swamy</Link><Link to="/application">Membership</Link><Link to="/payments">My Payments</Link><Link to="/donate">Donate</Link>{["admin","super_admin"].includes(profile?.role)&&<Link to="/admin">Admin</Link>}<button className="linkbtn" onClick={()=>supabase.auth.signOut()}>Sign out</button></nav>}</header><main className="wrap"><Routes><Route path="/login" element={user?<Navigate to="/"/>:<Auth/>}/><Route path="*" element={!user?<Navigate to="/login"/>:<Routes><Route path="/" element={profile?.approval_status==="approved"||["admin","super_admin"].includes(profile?.role)?<Home user={user} profile={profile}/>:<PendingApproval profile={profile}/>}/><Route path="/poojai" element={profile?.approval_status==="approved"||["admin","super_admin"].includes(profile?.role)?<Events user={user}/>:<PendingApproval profile={profile}/>}/><Route path="/announcements" element={profile?.approval_status==="approved"||["admin","super_admin"].includes(profile?.role)?<Announcements/>:<PendingApproval profile={profile}/>}/><Route path="/guruswamy" element={profile?.approval_status==="approved"||["admin","super_admin"].includes(profile?.role)?<GuruSwamyPage/>:<PendingApproval profile={profile}/>}/><Route path="/application" element={profile?.approval_status==="approved"||["admin","super_admin"].includes(profile?.role)?<Application user={user}/>:<PendingApproval profile={profile}/>}/><Route path="/payments" element={profile?.approval_status==="approved"||["admin","super_admin"].includes(profile?.role)?<MemberPayments user={user}/>:<PendingApproval profile={profile}/>}/><Route path="/donate" element={profile?.approval_status==="approved"||["admin","super_admin"].includes(profile?.role)?<Donation user={user}/>:<PendingApproval profile={profile}/>}/><Route path="/admin" element={["admin","super_admin"].includes(profile?.role)?<Admin profile={profile}/>:<Navigate to="/"/>}/><Route path="*" element={<Navigate to="/"/>}/></Routes>}/></Routes></main><footer>SASTA • Devotee Community Portal • Poojai, Yatra, Events & Announcements</footer></>}
function Auth(){const[mode,setMode]=useState("login"),[email,E]=useState(""),[password,P]=useState(""),[name,N]=useState(""),[mobile,MB]=useState(""),[msg,M]=useState("");async function go(e){e.preventDefault();M("");if(mode==="signup"&&!/^\+?[0-9][0-9\s-]{7,17}$/.test(mobile)){M("Enter a valid mobile number with country code, for example +60123456789.");return;}if(mode==="signup"){const{error}=await supabase.auth.signUp({email,password,options:{data:{full_name:name,mobile_no:mobile}}});M(error?.message||"Registration submitted. Verify your email, then wait for SASTA administrator approval before accessing member services.");}else{const{error}=await supabase.auth.signInWithPassword({email,password});if(error)M(error.message);}}return <section className="panel narrow"><h1>{mode==="login"?"Devotee login":"Create devotee account"}</h1><p>Sign in to view SASTA activities, RSVP for Poojai and receive announcements.</p><form onSubmit={go}>{mode==="signup"&&<><Field label="Full name / Nama penuh" value={name} onChange={N} required/><Field label="Valid mobile number (with country code)" type="tel" value={mobile} onChange={MB} required/></>}<Field label="Email address" type="email" value={email} onChange={E} required/><Field label="Password" type="password" value={password} onChange={P} required/><button className="primary">{mode==="login"?"Sign in":"Create account"}</button></form>{msg&&<p className="notice">{msg}</p>}<button className="textbtn" onClick={()=>setMode(mode==="login"?"signup":"login")}>{mode==="login"?"Create an account":"Already registered? Sign in"}</button></section>}
function Home({user,profile}){const[events,setEvents]=useState([]),[news,setNews]=useState([]),[app,setApp]=useState(null);useEffect(()=>{supabase.from("sasta_events").select("*").eq("published",true).gte("event_date",new Date().toISOString().slice(0,10)).order("event_date").limit(3).then(({data})=>setEvents(data||[]));supabase.from("sasta_announcements").select("*").eq("published",true).order("created_at",{ascending:false}).limit(3).then(({data})=>setNews(data||[]));supabase.from("membership_applications").select("*").eq("user_id",user.id).order("submitted_at",{ascending:false}).limit(1).maybeSingle().then(({data})=>setApp(data));},[user]);return <><section className="hero"><span className="eyebrow">SASTA DEVOTEE COMMUNITY PORTAL</span><h1>Vanakkam{profile?.full_name?", "+profile.full_name:""}, welcome.</h1><p>Find upcoming Poojai, view event venues, RSVP your attendance and stay connected with SASTA announcements and community activities.</p><div className="heroactions"><Link className="primary inline" to="/poojai">Explore Poojai & Events</Link><Link className="ghost inline" to="/guruswamy">Meet our Guru Swamies</Link><Link className="ghost inline" to="/announcements">Latest announcements</Link></div></section><div className="sectionhead"><h2>Upcoming Poojai & Events</h2><Link to="/poojai">View all →</Link></div>{events.length?<div className="cards">{events.map(e=><EventCard key={e.id} event={e} user={user}/>)}</div>:<div className="panel muted">No upcoming events have been published yet. Please check again later.</div>}<div className="sectionhead"><h2>Latest announcements</h2><Link to="/announcements">View all →</Link></div>{news.length?news.map(n=><AnnouncementCard key={n.id} item={n}/>):<div className="panel muted">There are no announcements at the moment.</div>}<section className="panel membershipbox"><div><h3>Membership application</h3><p className="muted">{app?`Your latest application: ${app.application_no} — ${app.status}.`:"Complete your SASTA membership particulars and pilgrimage history."}</p></div><Link className="primary inline" to="/application">{app?"View / Update":"Apply for membership"}</Link></section></>}
function EventCard({event,user}){const[status,S]=useState(""),[count,C]=useState(0);useEffect(()=>{supabase.from("sasta_event_rsvps").select("id",{count:"exact",head:true}).eq("event_id",event.id).then(({count})=>C(count||0));supabase.from("sasta_event_rsvps").select("id").eq("event_id",event.id).eq("user_id",user.id).maybeSingle().then(({data})=>S(data?"You have RSVP'd":""));},[event.id,user.id]);async function rsvp(){const{error}=await supabase.from("sasta_event_rsvps").insert({event_id:event.id,user_id:user.id});if(error)S(error.code==="23505"?"You have already RSVP'd":error.message);else{S("Your attendance is confirmed. Thank you!");C(v=>v+1);}}return <article className="eventcard"><div className="eventdate"><b>{new Date(event.event_date+"T00:00:00").getDate()}</b><span>{new Date(event.event_date+"T00:00:00").toLocaleDateString("en",{month:"short"})}</span></div><div className="eventbody"><span className="eyebrow">{event.event_type||"SASTA ACTIVITY"}</span><h3>{event.title}</h3><p>{event.description||""}</p><div className="eventmeta"><span>◷ {event.event_time||"Time TBC"}</span><span>⌖ {event.venue}</span></div>{event.address&&<a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(event.address)}`} target="_blank" rel="noreferrer">View location / Directions ↗</a>}<div className="eventbottom"><small>{count} RSVP{count===1?"":"s"}</small><button className="primary" onClick={rsvp} disabled={!!status}>{status?"RSVP recorded":"RSVP attendance"}</button></div>{status&&<small className="successmsg">{status}</small>}</div></article>}
function Events({user}){const[events,setEvents]=useState([]),[filter,F]=useState("all");useEffect(()=>{supabase.from("sasta_events").select("*").eq("published",true).order("event_date").then(({data})=>setEvents(data||[]));},[]);const shown=events.filter(e=>filter==="all"||e.event_type===filter);const types=[...new Set(events.map(e=>e.event_type).filter(Boolean))];return <><span className="eyebrow">SASTA CALENDAR</span><h1>Poojai & Devotee Events</h1><p className="muted">Check the date, time and venue. Open directions and RSVP to let the organisers know you are attending.</p><div className="filters"><button className={filter==="all"?"selected":""} onClick={()=>F("all")}>All activities</button>{types.map(t=><button className={filter===t?"selected":""} key={t} onClick={()=>F(t)}>{t}</button>)}</div>{shown.length?<div className="cards">{shown.map(e=><EventCard key={e.id} event={e} user={user}/>)}</div>:<div className="panel muted">No events available in this category yet.</div>}</>}
function AnnouncementCard({item}){return <article className="panel announcement"><div className="announcementtop"><span className="eyebrow">{item.category||"ANNOUNCEMENT"}</span><small>{new Date(item.created_at).toLocaleDateString()}</small></div><h3>{item.title}</h3><p>{item.body}</p>{item.attachment_url&&<a href={item.attachment_url} target="_blank" rel="noreferrer">Open attachment ↗</a>}</article>}
function Announcements(){const[items,I]=useState([]);useEffect(()=>{supabase.from("sasta_announcements").select("*").eq("published",true).order("created_at",{ascending:false}).then(({data})=>I(data||[]));},[]);return <><span className="eyebrow">STAY CONNECTED</span><h1>SASTA Announcements</h1><p className="muted">Official notices, Poojai updates, Yatra information and community news.</p>{items.length?items.map(n=><AnnouncementCard key={n.id} item={n}/>):<div className="panel muted">No announcements published yet.</div>}</>}
function GuruSwamyPage() {
  const [profiles, setProfiles] = useState([]);
  useEffect(() => {
    supabase.from("sasta_guruswamy_profiles").select("*")
      .eq("status", "approved").eq("published", true)
      .order("featured", { ascending: false }).order("guru_name")
      .then(({ data }) => setProfiles(data || []));
  }, []);
  return <>
    <section className="hero guruhero">
      <span className="eyebrow">SASTA • HONOURING SPIRITUAL GUIDANCE</span>
      <h1>Guru Swamy Directory</h1>
      <p>A dedicated tribute to Guru Swamies whose spiritual leadership, pilgrimage experience and service have contributed to the Sabarimala tradition and devotee community.</p>
    </section>
    <div className="guruintro"><h2>Recognising Spiritual Leadership &amp; Service</h2><p className="muted">Profiles are published by SASTA administrators following verification.</p></div>
    {profiles.length ? <div className="gurugrid">{profiles.map(g => <article className={`gurucard ${g.featured ? "featured" : ""}`} key={g.id}>
      {g.photo_url ? <img className="guruportrait" src={g.photo_url} alt={g.guru_name}/> : <div className="guruplaceholder">ॐ</div>}
      <div className="gurudetails">{g.featured && <span className="honourlabel">FEATURED GURU SWAMY</span>}
        <span className="eyebrow">{g.honorific_title || "RECOGNISED GURU SWAMY"}</span><h2>{g.guru_name}</h2>
        {g.title_conferred_by && <p className="conferred">Title conferred by <b>{g.title_conferred_by}</b>{g.title_conferred_location ? `, ${g.title_conferred_location}` : ""}{g.title_conferred_date ? ` • ${dateFmt(g.title_conferred_date)}` : ""}</p>}
        {g.guru_contact_no && <p><b>Guru Swamy Contact:</b> <a href={`tel:${g.guru_contact_no}`}>{g.guru_contact_no}</a></p>}
        <div className="gurustats"><div><b>{g.years_perum_pathai ?? "—"}</b><small>Years • Perum Pathai</small></div><div><b>{g.years_sirum_pathai ?? "—"}</b><small>Years • Sirum Pathai</small></div><div><b>{g.total_sabarimala_yatras ?? "—"}</b><small>Sabarimala pilgrimages</small></div></div>
        {g.spiritual_lineage && <p><b>Guru Parampara:</b> {g.spiritual_lineage}</p>}{g.biography && <p className="gurubio">{g.biography}</p>}{g.devotees_guided != null && <p className="muted">Devotees guided: {g.devotees_guided}</p>}
      </div></article>)}</div> : <div className="panel muted">Guru Swamy profiles will be displayed here once SASTA has verified and approved the details.</div>}
    <p className="disclaimer">The information displayed is based on details provided to and verified by SASTA.</p>
  </>;
}
function Field({ label, value, onChange, type = "text", required = false, textarea = false, disabled = false }) {
  return <label className="field"><span>{label}{required ? " *" : ""}</span>
    {textarea || type === "textarea"
      ? <textarea value={value || ""} required={required} disabled={disabled} onChange={e => onChange(e.target.value)} rows="3"/>
      : <input type={type} value={value || ""} required={required} disabled={disabled} onChange={e => onChange(e.target.value)}/>}
  </label>;
}
function Application({ user }) {
  const [data, setData] = useState({ ...blank, email: user.email || "" });
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [existing, setExisting] = useState(null);
  useEffect(() => {
    let active = true;
    supabase.from("membership_applications").select("*").eq("user_id", user.id)
      .order("submitted_at", { ascending: false }).limit(1).maybeSingle()
      .then(({ data: application, error }) => {
        if (!active) return;
        if (error) setMsg(error.message);
        if (application) {
          setExisting(application);
          setData({ ...blank, ...application });
        }
      });
    return () => { active = false; };
  }, [user.id]);

  const update = (key, value) => setData(current => ({ ...current, [key]: value }));
  const editable = !existing || existing.status === "rejected";

  async function submit(event) {
    event.preventDefault();
    if (!editable) return;
    setBusy(true); setMsg("");
    const payload = { ...data, user_id: user.id, email: user.email, status: "pending", declaration_accepted: true };
    ["id", "application_no", "membership_no", "submitted_at", "reviewed_at", "reviewed_by", "admin_notes"].forEach(key => delete payload[key]);
    try {
      let result;
      if (existing?.status === "rejected") {
        result = await supabase.from("membership_applications").update({
          ...payload, submitted_at: new Date().toISOString(), reviewed_at: null, reviewed_by: null
        }).eq("id", existing.id).select("*").single();
      } else {
        result = await supabase.from("membership_applications").insert(payload).select("*").single();
      }
      if (result.error) throw result.error;
      setExisting(result.data);
      setData({ ...blank, ...result.data });
      await makeMembershipPdf(result.data);
      setMsg("Membership application submitted. Your application PDF has been generated and downloaded.");
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (error) {
      setMsg(error.message || "Unable to save your application. Please try again.");
    } finally { setBusy(false); }
  }

  async function deleteRejected() {
    if (!existing || existing.status !== "rejected") return;
    if (!window.confirm("Delete this rejected membership application permanently?")) return;
    setBusy(true); setMsg("");
    const { error } = await supabase.from("membership_applications").delete().eq("id", existing.id);
    setBusy(false);
    if (error) { setMsg(error.message); return; }
    setExisting(null); setData({ ...blank, email: user.email || "" });
    setMsg("Rejected application deleted. You may now submit a new application.");
  }

  async function downloadApplication() {
    try { await makeMembershipPdf(existing || data); }
    catch (error) { setMsg(error.message || "Unable to generate the application PDF."); }
  }

  return <div className="application-page">
    <section className="application-heading"><span className="eyebrow">SASTA MEMBERSHIP • BORANG KEAHLIAN</span><h1>Membership Application</h1><p>Complete the form below to submit your membership particulars and Sabarimala pilgrimage history.</p><div className="application-meta"><span><b>18</b> information fields</span><span><b>3</b> simple sections</span><span>Annual membership fee: RM10.00 / year</span></div></section>
    {existing && <section className="panel application-status"><b>Application:</b> {existing.application_no} &nbsp; <b>Status:</b> {existing.status.toUpperCase()}
      <div className="actions"><button type="button" onClick={downloadApplication}>Download application PDF</button>
        {existing.status === "rejected" && <button type="button" className="danger" disabled={busy} onClick={deleteRejected}>Delete rejected application</button>}
      </div>
      {existing.status === "rejected" && <p className="muted">Your application was rejected. You can correct the details and resubmit this same application.</p>}
      {existing.status === "pending" && <p className="muted">Your application is under review. You can download the submitted PDF while it is pending.</p>}
      {existing.status === "approved" && <p className="muted">Your membership application has been approved.</p>}
    </section>}
    <form className="application-form" onSubmit={submit}>
      <section className="form-section"><div className="form-section-title"><span className="section-number">01</span><div><h2>Member particulars</h2><p>Maklumat ahli • Your personal and contact information</p></div></div><div className="formgrid">{fields.slice(0, 13).map(([key, label, type, required]) => <Field key={key} label={label} type={type || "text"} textarea={type === "textarea"} value={data[key]} required={!!required} disabled={!editable} onChange={value => update(key, value)}/>)}</div></section>
      <section className="form-section"><div className="form-section-title"><span className="section-number">02</span><div><h2>Sabarimala pilgrimage history</h2><p>Sejarah Yatra Sabarimala • Share your pilgrimage experience</p></div></div><div className="formgrid">{fields.slice(13).map(([key, label, type]) => <Field key={key} label={label} type={type || "text"} textarea={type === "textarea"} value={data[key]} disabled={!editable} onChange={value => update(key, value)}/>)}</div></section>
      <section className="form-section declaration-section"><div className="form-section-title"><span className="section-number">03</span><div><h2>Declaration &amp; signature</h2><p>Pengakuan • Confirm your submitted information</p></div></div><p className="declaration-copy">I declare that the information provided in this application is true and correct, and agree to follow the rules and guidelines of the association.</p><div className="formgrid"><Field label="Signature (type your full name)" value={data.signature_name} onChange={value => update("signature_name", value)} required disabled={!editable}/><Field label="Date / Tarikh" type="date" value={data.signature_date} onChange={value => update("signature_date", value)} required disabled={!editable}/></div><label className="check declaration-check"><input type="checkbox" checked={!!data.declaration_accepted} disabled={!editable} onChange={e => update("declaration_accepted", e.target.checked)} required/><span>I confirm that the information provided is true and correct.</span></label>
        <div className="submit-row"><p>{editable ? "Your application will be reviewed by an authorised SASTA administrator." : "This application is currently read-only."}</p>{editable && <button className="primary submit-application" disabled={busy}>{busy ? "Saving application…" : existing?.status === "rejected" ? "Update & resubmit application" : "Submit membership application"}</button>}</div>
      </section>
    </form>
    {msg && <p className="notice application-message" role="status">{msg}</p>}
  </div>;
}
function PendingApproval({profile}){return <section className="panel narrow"><span className="eyebrow">SASTA MEMBER ACCESS</span><h1>Account awaiting approval</h1><p>Your registration has been received. Please verify your email address and wait for an administrator to approve your account. Member services will become available after approval.</p><p><b>Status:</b> {profile?.approval_status||"Pending review"}</p></section>}
function MemberPayments({ user }) {
  const [rows, setRows] = useState([]);
  const [amount, setAmount] = useState("");
  const [month, setMonth] = useState(new Date().toISOString().slice(0, 7));
  const [method, setMethod] = useState("Online transfer");
  const [reference, setReference] = useState("");
  const [proof, setProof] = useState(null);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [proofLinks, setProofLinks] = useState({});
  const [memberInfo, setMemberInfo] = useState({});

  async function load() {
    const { data, error } = await supabase.from("membership_payments").select("*").eq("user_id", user.id).order("created_at", { ascending: false });
    if (error) setMsg(error.message);
    setRows(data || []);
    const links = {};
    for (const row of data || []) {
      if (row.proof_path) {
        try { links[row.id] = await signedProofUrl(row.proof_path); } catch { /* a proof link may expire or be unavailable */ }
      } else if (row.proof_url) links[row.id] = row.proof_url;
    }
    setProofLinks(links);
  }
  useEffect(() => {
    load();
    supabase.from("profiles").select("full_name,mobile_no,email").eq("id", user.id).maybeSingle().then(({ data }) => setMemberInfo(data || {}));
  }, [user.id]);

  async function submit(event) {
    event.preventDefault(); setBusy(true); setMsg("");
    if (method !== "Cash" && !reference.trim()) { setBusy(false); setMsg("Enter the bank or cheque reference number."); return; }
    if (method !== "Cash" && !proof) { setBusy(false); setMsg("Attach the payment slip or receipt for verification."); return; }
    try {
      const proofPath = await uploadProof(proof, user.id);
      const { error } = await supabase.from("membership_payments").insert({
        user_id: user.id, member_name: memberInfo.full_name || user.user_metadata?.full_name || user.email,
        payer_contact: memberInfo.mobile_no || user.user_metadata?.mobile_no || "", payer_email: memberInfo.email || user.email,
        amount: Number(amount), payment_month: month, reference_no: reference || null,
        payment_method: method, proof_path: proofPath, status: "pending"
      });
      if (error) throw error;
      setAmount(""); setReference(""); setProof(null);
      const fileInput = document.getElementById("membership-proof"); if (fileInput) fileInput.value = "";
      setMsg("Membership payment submitted for verification. Your A5 official receipt will be available after admin approval.");
      await load();
    } catch (error) { setMsg(error.message || "Unable to submit payment."); }
    finally { setBusy(false); }
  }

  async function download(row) {
    try { await downloadOfficialReceipt(row, "membership"); }
    catch (error) { setMsg(error.message); }
  }

  return <>
    <h1>My Membership Payments</h1><p className="muted">Submit your monthly membership payment and attach the payment proof. An official A5 landscape PDF receipt is issued after administrator approval.</p>
    <section className="panel"><form onSubmit={submit}><div className="formgrid">
      <Field label="Amount (RM)" type="number" value={amount} onChange={setAmount} required/>
      <Field label="Membership month" type="month" value={month} onChange={setMonth} required/>
      <label className="field"><span>Payment method *</span><select value={method} onChange={e => setMethod(e.target.value)}><option>Online transfer</option><option>Cheque</option><option>Cash</option></select></label>
      {method !== "Cash" && <Field label="Bank / cheque reference number" value={reference} onChange={setReference} required/>}
      <label className="field"><span>Payment receipt / slip {method !== "Cash" ? "*" : "(optional)"}</span><input id="membership-proof" type="file" accept=".pdf,.jpg,.jpeg,.png,.webp,application/pdf,image/jpeg,image/png,image/webp" onChange={e => setProof(e.target.files?.[0] || null)} required={method !== "Cash"}/><small>PDF, JPG, PNG or WEBP. Maximum 5 MB.</small></label>
    </div><button className="primary" disabled={busy}>{busy ? "Uploading…" : "Submit payment for approval"}</button></form>{msg && <p className="notice" role="status">{msg}</p>}</section>
    <h2>Payment history</h2>{rows.length ? rows.map(row => <div className="panel rowitem" key={row.id}><div><b>{row.payment_month} • RM {Number(row.amount).toFixed(2)}</b><p className="muted">{row.payment_method} • {row.status} • {row.receipt_no || "Receipt pending"}</p>{proofLinks[row.id] && <a href={proofLinks[row.id]} target="_blank" rel="noreferrer">View uploaded payment proof</a>}</div>{row.status === "approved" && row.receipt_no && <button className="primary" onClick={() => download(row)}>Download official receipt PDF</button>}</div>) : <div className="panel muted">No membership payments have been submitted yet.</div>}
  </>;
}

function Donation({ user }) {
  const [rows, setRows] = useState([]);
  const [name, setName] = useState(user.user_metadata?.full_name || "");
  const [contact, setContact] = useState(user.user_metadata?.mobile_no || "");
  const [email, setEmail] = useState(user.email || "");
  const [amount, setAmount] = useState("");
  const [purpose, setPurpose] = useState("");
  const [method, setMethod] = useState("Cash");
  const [reference, setReference] = useState("");
  const [proof, setProof] = useState(null);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [publicRows, setPublicRows] = useState([]);
  const [proofLinks, setProofLinks] = useState({});

  async function load() {
    const { data, error } = await supabase.from("sasta_donations").select("*").eq("user_id", user.id).order("created_at", { ascending: false });
    if (error) setMsg(error.message);
    setRows(data || []);
    const links = {};
    for (const row of data || []) {
      if (row.proof_path) {
        try { links[row.id] = await signedProofUrl(row.proof_path); } catch { /* keep the history usable if a file cannot be resolved */ }
      }
    }
    setProofLinks(links);
  }
  useEffect(() => {
    load();
    supabase.from("profiles").select("full_name,mobile_no,email").eq("id", user.id).maybeSingle().then(({ data }) => {
      if (!data) return;
      setName(current => current || data.full_name || "");
      setContact(current => current || data.mobile_no || "");
      setEmail(current => current || data.email || "");
    });
    supabase.from("sasta_donations").select("donor_name,amount,approved_at").eq("show_public", true).eq("status", "approved").order("approved_at", { ascending: false }).then(({ data }) => setPublicRows(data || []));
  }, [user.id]);

  async function submit(event) {
    event.preventDefault(); setBusy(true); setMsg("");
    if (method !== "Cash" && !reference.trim()) { setBusy(false); setMsg("Enter the cheque or bank transfer reference number."); return; }
    if (method !== "Cash" && !proof) { setBusy(false); setMsg("Upload the cheque copy or bank transfer slip."); return; }
    try {
      const proofPath = await uploadProof(proof, user.id);
      const { error } = await supabase.from("sasta_donations").insert({
        user_id: user.id, donor_name: name, contact_no: contact, donor_email: email || user.email,
        amount: Number(amount), purpose, payment_method: method,
        reference_no: method === "Cash" ? null : reference,
        proof_path: proofPath, status: "pending", show_public: false
      });
      if (error) throw error;
      setAmount(""); setReference(""); setProof(null);
      const fileInput = document.getElementById("donation-proof"); if (fileInput) fileInput.value = "";
      setMsg("Donation submitted. SASTA will verify and approve it before issuing the official receipt by email.");
      await load();
    } catch (error) { setMsg(error.message || "Unable to submit donation."); }
    finally { setBusy(false); }
  }

  async function download(row) {
    try { await downloadOfficialReceipt(row, "donation"); }
    catch (error) { setMsg(error.message); }
  }

  return <>
    <h1>Donation to SASTA</h1><p className="muted">Provide your donor details and select how the donation was made. Official receipts are emailed after SASTA admin approval.</p>
    <section className="panel"><form onSubmit={submit}><div className="formgrid">
      <Field label="Donor name" value={name} onChange={setName} required/>
      <Field label="Contact number" type="tel" value={contact} onChange={setContact} required/>
      <Field label="Email address for official receipt" type="email" value={email} onChange={setEmail} required/>
      <Field label="Purpose of donation" value={purpose} onChange={setPurpose} required/>
      <Field label="Donation amount (RM)" type="number" value={amount} onChange={setAmount} required/>
      <label className="field"><span>How was the donation made? *</span><select value={method} onChange={e => { setMethod(e.target.value); setReference(""); setProof(null); }}><option>Cash</option><option>Cheque</option><option>Online transfer</option></select></label>
      {method !== "Cash" && <Field label={method === "Cheque" ? "Cheque reference number" : "Bank transfer reference number"} value={reference} onChange={setReference} required/>}
      {method !== "Cash" && <label className="field"><span>{method === "Cheque" ? "Cheque copy / deposit slip *" : "Bank transfer slip *"}</span><input id="donation-proof" type="file" accept=".pdf,.jpg,.jpeg,.png,.webp,application/pdf,image/jpeg,image/png,image/webp" onChange={e => setProof(e.target.files?.[0] || null)} required/><small>PDF, JPG, PNG or WEBP. Maximum 5 MB.</small></label>}
    </div><p className="muted">Cash: no reference or attachment is required. Cheque and online transfer: enter the reference number and attach supporting proof.</p><button className="primary" disabled={busy}>{busy ? "Submitting…" : "Submit donation for approval"}</button></form>{msg && <p className="notice" role="status">{msg}</p>}</section>
    <h2>My donations</h2>{rows.length ? rows.map(row => <div className="panel rowitem" key={row.id}><div><b>RM {Number(row.amount).toFixed(2)} • {row.purpose}</b><p className="muted">{row.payment_method} • {row.status} • {row.receipt_no || "Receipt pending"}</p>{proofLinks[row.id] && <a href={proofLinks[row.id]} target="_blank" rel="noreferrer">View attached payment proof</a>}{row.email_sent_at && <small className="muted"> Official receipt emailed on {dateFmt(row.email_sent_at.slice(0, 10))}</small>}</div>{row.status === "approved" && row.receipt_no && <button className="primary" onClick={() => download(row)}>Download donation receipt PDF</button>}</div>) : <div className="panel muted">No donations have been submitted yet.</div>}
    <h2>Approved donations</h2><div className="tablewrap"><table><thead><tr><th>Donor</th><th>Amount (RM)</th><th>Date</th></tr></thead><tbody>{publicRows.map((row, index) => <tr key={index}><td>{row.donor_name}</td><td>{Number(row.amount).toFixed(2)}</td><td>{new Date(row.approved_at).toLocaleDateString("en-MY")}</td></tr>)}</tbody></table></div>
  </>;
}


function Admin({ profile }) {
  const [tab, setTab] = useState("members");
  const [events, setEvents] = useState([]);
  const [news, setNews] = useState([]);
  const [apps, setApps] = useState([]);
  const [gurus, setGurus] = useState([]);
  const [accounts, setAccounts] = useState([]);
  const [dues, setDues] = useState([]);
  const [donations, setDonations] = useState([]);
  const [message, setMessage] = useState("");
  const [busyId, setBusyId] = useState(null);
  const [guruEditingId, setGuruEditingId] = useState(null);
  const [guru, setGuru] = useState({
    guru_name: "", honorific_title: "", guru_contact_no: "", title_conferred_by: "",
    title_conferred_date: "", title_conferred_location: "", spiritual_lineage: "",
    years_perum_pathai: "", years_sirum_pathai: "", total_sabarimala_yatras: "",
    devotees_guided: "", biography: "", photo_url: "", published: false, featured: false, status: "pending"
  });
  const [eventForm, setEventForm] = useState({ title: "", event_type: "Poojai", event_date: "", event_time: "", venue: "", address: "", description: "", published: true });
  const [announcementForm, setAnnouncementForm] = useState({ title: "", category: "Announcement", body: "", attachment_url: "", published: true });
  const [financeType, setFinanceType] = useState("all");
  const [financeStatus, setFinanceStatus] = useState("all");
  const [financeSearch, setFinanceSearch] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [proofLinks, setProofLinks] = useState({});

  async function load() {
    const [eventResult, newsResult, appResult, guruResult, accountResult, duesResult, donationResult] = await Promise.all([
      supabase.from("sasta_events").select("*").order("event_date"),
      supabase.from("sasta_announcements").select("*").order("created_at", { ascending: false }),
      supabase.from("membership_applications").select("*").order("submitted_at", { ascending: false }),
      supabase.from("sasta_guruswamy_profiles").select("*").order("created_at", { ascending: false }),
      supabase.from("profiles").select("*").order("created_at", { ascending: false }),
      supabase.from("membership_payments").select("*").order("created_at", { ascending: false }),
      supabase.from("sasta_donations").select("*").order("created_at", { ascending: false })
    ]);
    for (const result of [eventResult, newsResult, appResult, guruResult, accountResult, duesResult, donationResult]) {
      if (result.error) setMessage(result.error.message);
    }
    setEvents(eventResult.data || []); setNews(newsResult.data || []); setApps(appResult.data || []);
    setGurus(guruResult.data || []); setAccounts(accountResult.data || []); setDues(duesResult.data || []); setDonations(donationResult.data || []);
    const links = {};
    for (const row of [...(duesResult.data || []), ...(donationResult.data || [])]) {
      if (row.proof_path) {
        try { links[row.id] = await signedProofUrl(row.proof_path); } catch { /* admin list remains usable when a proof is unavailable */ }
      } else if (row.proof_url) links[row.id] = row.proof_url;
    }
    setProofLinks(links);
  }
  useEffect(() => { load(); }, []);

  async function remove(table, id) {
    if (!window.confirm("Delete this item permanently?")) return;
    const { error } = await supabase.from(table).delete().eq("id", id);
    setMessage(error?.message || "Record deleted.");
    if (!error) load();
  }

  async function reviewApplication(application, status) {
    setBusyId(application.id); setMessage("");
    const membershipNo = status === "approved"
      ? (application.membership_no || `SASTA-${new Date().getFullYear()}-${String(Date.now()).slice(-5)}`)
      : application.membership_no;
    const { error } = await supabase.from("membership_applications").update({
      status, membership_no: membershipNo, reviewed_at: new Date().toISOString(), reviewed_by: profile.id
    }).eq("id", application.id);
    setBusyId(null); setMessage(error?.message || `Application ${status}.`);
    if (!error) load();
  }

  async function deleteAccount(account) {
    if (profile?.role !== "super_admin") return;
    if (!window.confirm(`Permanently delete the account for ${account.email || account.full_name}? This cannot be undone.`)) return;
    setBusyId(account.id); setMessage("");
    try {
      const result = await callSuperAdminApi("/api/admin/delete-user", { userId: account.id });
      setMessage(result.message || "Account deleted.");
      await load();
    } catch (error) { setMessage(error.message || "Unable to delete account."); }
    finally { setBusyId(null); }
  }

  async function addEvent(event) {
    event.preventDefault();
    const { error } = await supabase.from("sasta_events").insert({ ...eventForm, created_by: profile.id });
    setMessage(error?.message || "Event saved.");
    if (!error) { setEventForm({ title: "", event_type: "Poojai", event_date: "", event_time: "", venue: "", address: "", description: "", published: true }); load(); }
  }
  async function addNews(event) {
    event.preventDefault();
    const { error } = await supabase.from("sasta_announcements").insert({ ...announcementForm, created_by: profile.id });
    setMessage(error?.message || "Announcement saved.");
    if (!error) { setAnnouncementForm({ title: "", category: "Announcement", body: "", attachment_url: "", published: true }); load(); }
  }

  const emptyGuru = {
    guru_name: "", honorific_title: "", guru_contact_no: "", title_conferred_by: "",
    title_conferred_date: "", title_conferred_location: "", spiritual_lineage: "",
    years_perum_pathai: "", years_sirum_pathai: "", total_sabarimala_yatras: "",
    devotees_guided: "", biography: "", photo_url: "", published: false, featured: false, status: "pending"
  };
  async function saveGuru(event) {
    event.preventDefault(); setMessage("");
    const payload = { ...guru, created_by: profile.id, published: guru.status === "approved", status: guru.status || "pending" };
    delete payload.id;
    for (const key of ["years_perum_pathai", "years_sirum_pathai", "total_sabarimala_yatras", "devotees_guided"]) {
      payload[key] = payload[key] === "" ? null : Number(payload[key]);
    }
    const result = guruEditingId
      ? await supabase.from("sasta_guruswamy_profiles").update(payload).eq("id", guruEditingId)
      : await supabase.from("sasta_guruswamy_profiles").insert(payload);
    setMessage(result.error?.message || (guruEditingId ? "Guru Swamy profile updated." : "Guru Swamy profile submitted for approval."));
    if (!result.error) { setGuru(emptyGuru); setGuruEditingId(null); load(); }
  }
  function editGuru(item) {
    setGuruEditingId(item.id);
    setGuru({ ...emptyGuru, ...item, published: !!item.published });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }
  async function setGuruStatus(item, status) {
    const { error } = await supabase.from("sasta_guruswamy_profiles").update({ status, published: status === "approved" }).eq("id", item.id);
    setMessage(error?.message || `Guru Swamy profile ${status}.`);
    if (!error) load();
  }
  async function downloadGuru(item) {
    try { const blob = await createGuruSwamyPdfBlob(item); downloadBlob(blob, `SASTA-Guru-Swamy-${item.guru_name.replace(/[^a-z0-9]+/gi, "-")}.pdf`); }
    catch (error) { setMessage(error.message); }
  }

  async function approveMembershipPayment(row) {
    setBusyId(row.id); setMessage("");
    try {
      const receiptNo = row.receipt_no || await nextReceiptNumber("membership");
      const { error } = await supabase.from("membership_payments").update({
        status: "approved", receipt_no: receiptNo, approved_at: new Date().toISOString(), approved_by: profile.id
      }).eq("id", row.id);
      if (error) throw error;
      setMessage(`Membership payment approved. Receipt ${receiptNo} issued. The submission has been removed from the pending queue.`); await load();
    } catch (error) { setMessage(error.message || "Unable to approve payment."); }
    finally { setBusyId(null); }
  }
  async function rejectMembershipPayment(row) {
    setBusyId(row.id); setMessage("");
    const { error } = await supabase.from("membership_payments").update({ status: "rejected" }).eq("id", row.id);
    setBusyId(null); setMessage(error?.message || "Membership payment rejected and removed from the pending queue.");
    if (!error) await load();
  }
  async function approveDonation(row) {
    setBusyId(row.id); setMessage("");
    try {
      const receiptNo = row.receipt_no || await nextReceiptNumber("donation");
      const approvedAt = new Date().toISOString();
      const { error } = await supabase.from("sasta_donations").update({
        status: "approved", receipt_no: receiptNo, approved_at: approvedAt,
        approved_by: profile.id, show_public: true
      }).eq("id", row.id);
      if (error) throw error;
      const approvedRecord = { ...row, status: "approved", receipt_no: receiptNo, approved_at: approvedAt };
      try {
        await emailDonationReceipt(approvedRecord);
        await supabase.from("sasta_donations").update({ email_sent_at: new Date().toISOString() }).eq("id", row.id);
        setMessage(`Donation approved. Receipt ${receiptNo} was emailed to ${row.donor_email}.`);
      } catch (emailError) {
        setMessage(`Donation approved and receipt ${receiptNo} issued, but email was not sent: ${emailError.message}. Use “Email receipt” to retry after configuring email.`);
      }
      await load();
    } catch (error) { setMessage(error.message || "Unable to approve donation."); }
    finally { setBusyId(null); }
  }
  async function resendDonationReceipt(row) {
    setBusyId(row.id); setMessage("");
    try {
      await emailDonationReceipt(row);
      const { error } = await supabase.from("sasta_donations").update({ email_sent_at: new Date().toISOString() }).eq("id", row.id);
      if (error) throw error;
      setMessage(`Official donation receipt emailed to ${row.donor_email}.`); load();
    } catch (error) { setMessage(`Email could not be sent: ${error.message}`); }
    finally { setBusyId(null); }
  }
  async function rejectDonation(row) {
    const { error } = await supabase.from("sasta_donations").update({ status: "rejected", show_public: false }).eq("id", row.id);
    setMessage(error?.message || "Donation rejected."); if (!error) load();
  }

  const financeRows = [
    ...dues.map(row => ({ ...row, type: "membership", payer: row.member_name, payment_for: row.payment_month })),
    ...donations.map(row => ({ ...row, type: "donation", payer: row.donor_name, payment_for: row.purpose }))
  ].sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
  const filteredFinance = financeRows.filter(row => {
    const date = String(row.created_at || "").slice(0, 10);
    const haystack = [row.payer, row.payer_email, row.donor_email, row.reference_no, row.receipt_no, row.payment_for, row.payment_method].join(" ").toLowerCase();
    return (financeType === "all" || row.type === financeType)
      && (financeStatus === "all" || row.status === financeStatus)
      && (!dateFrom || date >= dateFrom) && (!dateTo || date <= dateTo)
      && (!financeSearch || haystack.includes(financeSearch.toLowerCase()));
  });
  const approvedTotal = filteredFinance.filter(row => row.status === "approved").reduce((sum, row) => sum + Number(row.amount || 0), 0);
  const pendingTotal = filteredFinance.filter(row => row.status === "pending").reduce((sum, row) => sum + Number(row.amount || 0), 0);
  const rejectedTotal = filteredFinance.filter(row => row.status === "rejected").reduce((sum, row) => sum + Number(row.amount || 0), 0);
  const approvedMembershipTotal = filteredFinance.filter(row => row.type === "membership" && row.status === "approved").reduce((sum, row) => sum + Number(row.amount || 0), 0);
  const approvedDonationTotal = filteredFinance.filter(row => row.type === "donation" && row.status === "approved").reduce((sum, row) => sum + Number(row.amount || 0), 0);

  function exportExcel() {
    const rows = filteredFinance.map(row => ({
      Type: row.type === "donation" ? "Donation" : "Membership",
      Date: row.created_at, Payer: row.payer, Contact: row.contact_no || row.payer_contact || "",
      Email: row.donor_email || row.payer_email || "", PaymentFor: row.payment_for,
      Method: row.payment_method, Reference: row.reference_no || "", AmountRM: Number(row.amount),
      Status: row.status, ReceiptNo: row.receipt_no || ""
    }));
    const book = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(book, XLSX.utils.json_to_sheet(rows), "Financial records");
    XLSX.writeFile(book, `SASTA-Financial-Records-${new Date().toISOString().slice(0, 10)}.xlsx`);
  }
  async function exportFinancialPdf() {
    try {
      const blob = await createFinancialReportBlob(filteredFinance, { approvedTotal, pendingTotal });
      downloadBlob(blob, `SASTA-Financial-Report-${new Date().toISOString().slice(0, 10)}.pdf`);
    } catch (error) { setMessage(error.message); }
  }

  return <>
    <span className="eyebrow">SASTA MANAGEMENT</span><h1>Administrator dashboard</h1>
    <div className="tabs">{[
      ["members", "Membership applications"], ["accounts", "Account approvals"], ["dues", "Membership payments"],
      ["donations", "Donations"], ["finance", "Financial dashboard"], ["gurus", "Guru Swamy profiles"],
      ["events", "Poojai & Events"], ["news", "Announcements"]
    ].map(([value, label]) => <button key={value} className={tab === value ? "selected" : ""} onClick={() => setTab(value)}>{label}</button>)}</div>
    {message && <p className="notice" role="status">{message}</p>}

    {tab === "members" && <><h2>Membership applications</h2><p className="muted">Approve, reject, download or delete application records. Applicants may edit or delete their own rejected application.</p><div className="tablewrap"><table><thead><tr><th>Application</th><th>Devotee</th><th>IC / Passport</th><th>Status</th><th>Actions</th></tr></thead><tbody>
      {apps.map(item => <tr key={item.id}><td>{item.application_no}</td><td>{item.full_name}<small>{item.email}</small></td><td>{item.ic_passport}</td><td>{item.status}</td><td className="actions"><button onClick={async () => { try { await makeMembershipPdf(item); } catch (error) { setMessage(error.message); } }}>PDF</button>{item.status !== "approved" && <button className="primary" disabled={busyId === item.id} onClick={() => reviewApplication(item, "approved")}>Approve</button>}{item.status !== "rejected" && <button className="danger" disabled={busyId === item.id} onClick={() => reviewApplication(item, "rejected")}>Reject</button>}<button className="danger" onClick={() => remove("membership_applications", item.id)}>Delete</button></td></tr>)}
    </tbody></table></div></>}

    {tab === "accounts" && <><h2>Member account approvals</h2><p className="muted">Only approved accounts can use member services. Super Admin can grant or revoke administrator access.</p>{accounts.map(account => <div className="panel rowitem account-row" key={account.id}><div className="account-summary"><b>{account.full_name || account.email}</b><p className="muted">{account.email} • {account.mobile_no || "Mobile not supplied"}</p><div className="account-tags"><span className={`status-pill status-${account.approval_status || "pending"}`}>{account.approval_status || "pending"}</span><span className="status-pill role-pill">{account.role || "member"}</span></div></div><div className="actions account-actions">{account.role !== "super_admin" && <><button className="primary" disabled={busyId === account.id || account.approval_status === "approved"} onClick={async () => { setBusyId(account.id); const { error } = await supabase.from("profiles").update({ approval_status: "approved" }).eq("id", account.id); setMessage(error?.message || "Account approved."); setBusyId(null); if (!error) load(); }}>Approve</button><button className="danger" disabled={busyId === account.id || account.approval_status === "rejected"} onClick={async () => { setBusyId(account.id); const { error } = await supabase.from("profiles").update({ approval_status: "rejected" }).eq("id", account.id); setMessage(error?.message || "Account rejected."); setBusyId(null); if (!error) load(); }}>Reject</button></>}{profile?.role === "super_admin" && account.role !== "super_admin" && <><button disabled={busyId === account.id} onClick={async () => { setBusyId(account.id); const { error } = await supabase.from("profiles").update({ role: account.role === "admin" ? "member" : "admin" }).eq("id", account.id); setMessage(error?.message || (account.role === "admin" ? "Administrator access removed." : "Administrator access granted.")); setBusyId(null); if (!error) load(); }}>{account.role === "admin" ? "Remove Admin" : "Make Admin"}</button><button className="danger" disabled={busyId === account.id} onClick={() => deleteAccount(account)}>Delete</button></>}</div></div>)}</>}

    {tab === "dues" && <><h2>Membership payment submissions</h2><p className="muted">Review the payment proof before approving and issuing the official A5 receipt. Completed decisions are moved out of this pending queue.</p>{dues.filter(row => row.status === "pending").length ? dues.filter(row => row.status === "pending").map(row => <div className="panel rowitem payment-review-row" key={row.id}><div><b>{row.member_name} • RM {Number(row.amount).toFixed(2)}</b><p className="muted">{row.payment_month} • {row.payment_method} • Ref: {row.reference_no || "—"}</p><p className="muted">Submitted {new Date(row.created_at).toLocaleString("en-MY")}</p>{proofLinks[row.id] ? <a href={proofLinks[row.id]} target="_blank" rel="noreferrer">Open payment proof</a> : <span className="muted">No attachment supplied</span>}</div><div className="actions">{proofLinks[row.id] && <button type="button" onClick={() => window.open(proofLinks[row.id], "_blank", "noopener,noreferrer")}>Preview</button>}<button className="primary" disabled={busyId === row.id} onClick={() => approveMembershipPayment(row)}>Approve &amp; Issue Receipt</button><button className="danger" disabled={busyId === row.id} onClick={() => rejectMembershipPayment(row)}>Reject</button></div></div>) : <div className="panel muted empty-state">No pending membership payment submissions. Approved and rejected records remain available in the Financial Dashboard.</div>}</>}

    {tab === "donations" && <><h2>Donation management</h2><p className="muted">Approve donations, issue the official receipt and email the PDF to the donor.</p>{donations.map(row => <div className="panel rowitem" key={row.id}><div><b>{row.donor_name} • RM {Number(row.amount).toFixed(2)}</b><p className="muted">{row.purpose} • {row.payment_method} • {row.status} • Ref: {row.reference_no || "Not applicable"} • {row.receipt_no || "Receipt pending"}</p><p className="muted">{row.contact_no || "No contact"} • {row.donor_email || "No email"}</p>{proofLinks[row.id] && <a href={proofLinks[row.id]} target="_blank" rel="noreferrer">View attachment</a>}{row.email_sent_at && <small className="muted"> • Receipt email sent {dateFmt(row.email_sent_at.slice(0, 10))}</small>}</div><div className="actions">{row.status === "pending" && <><button className="primary" disabled={busyId === row.id} onClick={() => approveDonation(row)}>Approve &amp; email receipt</button><button className="danger" onClick={() => rejectDonation(row)}>Reject</button></>}{row.status === "approved" && <><button onClick={() => downloadOfficialReceipt(row, "donation").catch(error => setMessage(error.message))}>Download receipt PDF</button><button disabled={busyId === row.id} onClick={() => resendDonationReceipt(row)}>Email receipt</button></>}</div></div>)}</>}

    {tab === "finance" && <><h2>Financial dashboard</h2><p className="muted">Combined membership payments and donations. The figures below follow the filters selected on this page.</p>
      <div className="finance-cards"><div className="panel"><small>Total approved collections</small><strong>RM {approvedTotal.toFixed(2)}</strong><span>{filteredFinance.filter(row => row.status === "approved").length} approved records</span></div><div className="panel"><small>Membership collections</small><strong>RM {approvedMembershipTotal.toFixed(2)}</strong><span>Approved membership payments</span></div><div className="panel"><small>Donation collections</small><strong>RM {approvedDonationTotal.toFixed(2)}</strong><span>Approved donations</span></div><div className="panel"><small>Pending verification</small><strong>RM {pendingTotal.toFixed(2)}</strong><span>{filteredFinance.filter(row => row.status === "pending").length} records</span></div><div className="panel"><small>Rejected payments</small><strong>RM {rejectedTotal.toFixed(2)}</strong><span>{filteredFinance.filter(row => row.status === "rejected").length} records</span></div><div className="panel"><small>Total filtered records</small><strong>{filteredFinance.length}</strong><span>Membership + donations</span></div></div>
      <section className="panel"><div className="formgrid finance-filters"><label className="field"><span>Record type</span><select value={financeType} onChange={e => setFinanceType(e.target.value)}><option value="all">All records</option><option value="membership">Membership payments</option><option value="donation">Donations</option></select></label><label className="field"><span>Status</span><select value={financeStatus} onChange={e => setFinanceStatus(e.target.value)}><option value="all">All statuses</option><option value="pending">Pending</option><option value="approved">Approved</option><option value="rejected">Rejected</option></select></label><Field label="Search payer / reference / receipt / purpose" value={financeSearch} onChange={setFinanceSearch}/><Field label="From date" type="date" value={dateFrom} onChange={setDateFrom}/><Field label="To date" type="date" value={dateTo} onChange={setDateTo}/></div><div className="actions finance-export"><button onClick={exportExcel}>Export Excel (.xlsx)</button><button onClick={exportFinancialPdf}>Download PDF report</button><button onClick={() => window.print()}>Print records</button></div></section>
      <div className="tablewrap"><table><thead><tr><th>Date</th><th>Type</th><th>Payer</th><th>Contact / Email</th><th>Payment for</th><th>Method / Ref</th><th>Receipt</th><th>Status</th><th>Amount (RM)</th><th>Proof</th></tr></thead><tbody>{filteredFinance.map(row => <tr key={`${row.type}-${row.id}`}><td>{new Date(row.created_at).toLocaleDateString("en-MY")}</td><td>{row.type === "donation" ? "Donation" : "Membership"}</td><td>{row.payer}</td><td>{row.contact_no || row.payer_contact || "-"}<small>{row.donor_email || row.payer_email || ""}</small></td><td>{row.payment_for}</td><td>{row.payment_method}<small>{row.reference_no || "-"}</small></td><td>{row.receipt_no || "-"}</td><td>{row.status}</td><td>{Number(row.amount).toFixed(2)}</td><td>{proofLinks[row.id] ? <a href={proofLinks[row.id]} target="_blank" rel="noreferrer">Open</a> : "-"}</td></tr>)}</tbody></table></div>
    </>}

    {tab === "gurus" && <><section className="panel"><span className="eyebrow">HONOURING SPIRITUAL LEADERSHIP</span><h2>{guruEditingId ? "Edit Guru Swamy Profile" : "Create Guru Swamy Profile"}</h2><form onSubmit={saveGuru}><div className="formgrid">
      <Field label="Guru Swamy full name" value={guru.guru_name} onChange={value => setGuru({ ...guru, guru_name: value })} required/>
      <Field label="Official spiritual title / Honorific title" value={guru.honorific_title} onChange={value => setGuru({ ...guru, honorific_title: value })} required/>
      <Field label="Guru Swamy Contact Number" type="tel" value={guru.guru_contact_no} onChange={value => setGuru({ ...guru, guru_contact_no: value })}/>
      <Field label="Name of Guru Swamy Who conferred the title" value={guru.title_conferred_by} onChange={value => setGuru({ ...guru, title_conferred_by: value })} required/>
      <Field label="Date title was conferred" type="date" value={guru.title_conferred_date} onChange={value => setGuru({ ...guru, title_conferred_date: value })}/>
      <Field label="Temple town / Location where title was conferred" value={guru.title_conferred_location} onChange={value => setGuru({ ...guru, title_conferred_location: value })}/>
      <Field label="Guru Parampara / Spiritual lineage" value={guru.spiritual_lineage} onChange={value => setGuru({ ...guru, spiritual_lineage: value })}/>
      <Field label="Years of participation in Perum Pathai" type="number" value={guru.years_perum_pathai} onChange={value => setGuru({ ...guru, years_perum_pathai: value })}/>
      <Field label="Years of participation in Sirum Pathai" type="number" value={guru.years_sirum_pathai} onChange={value => setGuru({ ...guru, years_sirum_pathai: value })}/>
      <Field label="Total number of Sabarimala pilgrimages completed" type="number" value={guru.total_sabarimala_yatras} onChange={value => setGuru({ ...guru, total_sabarimala_yatras: value })}/>
      <Field label="Number of devotees guided (if officially recorded)" type="number" value={guru.devotees_guided} onChange={value => setGuru({ ...guru, devotees_guided: value })}/>
      <Field label="Portrait photo URL (optional)" value={guru.photo_url} onChange={value => setGuru({ ...guru, photo_url: value })}/>
      <Field label="Biography / Spiritual service and contributions" textarea value={guru.biography} onChange={value => setGuru({ ...guru, biography: value })}/>
    </div><label className="check"><input type="checkbox" checked={!!guru.featured} onChange={e => setGuru({ ...guru, featured: e.target.checked })}/> Feature this Guru Swamy on the dedicated page</label><div className="actions"><button className="primary">{guruEditingId ? "Save profile changes" : "Submit profile for approval"}</button>{guruEditingId && <button type="button" onClick={() => { setGuru(emptyGuru); setGuruEditingId(null); }}>Cancel edit</button>}</div></form></section>
      <h2>Guru Swamy profile records</h2>{gurus.map(item => <div className="panel rowitem" key={item.id}><div><b>{item.honorific_title} {item.guru_name}</b><p className="muted">{item.title_conferred_by} • {item.status || (item.published ? "approved" : "pending")} • {item.guru_contact_no || "No contact number"}</p></div><div className="actions"><button onClick={() => downloadGuru(item)}>PDF</button><button onClick={() => editGuru(item)}>Edit</button>{item.status !== "approved" && <button className="primary" onClick={() => setGuruStatus(item, "approved")}>Approve</button>}{item.status !== "rejected" && <button className="danger" onClick={() => setGuruStatus(item, "rejected")}>Reject</button>}<button className="danger" onClick={() => remove("sasta_guruswamy_profiles", item.id)}>Delete</button></div></div>)}</>}

    {tab === "events" && <><section className="panel"><h2>Create Poojai / Event</h2><form onSubmit={addEvent}><div className="formgrid"><Field label="Event title" value={eventForm.title} onChange={value => setEventForm({ ...eventForm, title: value })} required/><label className="field"><span>Activity type</span><select value={eventForm.event_type} onChange={e => setEventForm({ ...eventForm, event_type: e.target.value })}><option>Poojai</option><option>Festival</option><option>Yatra</option><option>Community event</option><option>Meeting</option><option>Other</option></select></label><Field label="Date" type="date" value={eventForm.event_date} onChange={value => setEventForm({ ...eventForm, event_date: value })} required/><Field label="Time" value={eventForm.event_time} onChange={value => setEventForm({ ...eventForm, event_time: value })}/><Field label="Venue / Temple name" value={eventForm.venue} onChange={value => setEventForm({ ...eventForm, venue: value })} required/><Field label="Full address" value={eventForm.address} onChange={value => setEventForm({ ...eventForm, address: value })}/><Field label="Description / Details" textarea value={eventForm.description} onChange={value => setEventForm({ ...eventForm, description: value })}/></div><label className="check"><input type="checkbox" checked={eventForm.published} onChange={e => setEventForm({ ...eventForm, published: e.target.checked })}/> Publish immediately</label><button className="primary">Save Poojai / Event</button></form></section><h2>Manage events</h2>{events.map(item => <div className="panel rowitem" key={item.id}><div><b>{item.title}</b><p className="muted">{dateFmt(item.event_date)} • {item.venue} • {item.published ? "Published" : "Draft"}</p></div><button className="danger" onClick={() => remove("sasta_events", item.id)}>Delete</button></div>)}</>}

    {tab === "news" && <><section className="panel"><h2>Publish announcement</h2><form onSubmit={addNews}><div className="formgrid"><Field label="Announcement title" value={announcementForm.title} onChange={value => setAnnouncementForm({ ...announcementForm, title: value })} required/><label className="field"><span>Category</span><select value={announcementForm.category} onChange={e => setAnnouncementForm({ ...announcementForm, category: e.target.value })}><option>Announcement</option><option>Poojai update</option><option>Yatra notice</option><option>Important notice</option><option>Community news</option></select></label><Field label="Attachment URL (optional)" value={announcementForm.attachment_url} onChange={value => setAnnouncementForm({ ...announcementForm, attachment_url: value })}/><Field label="Announcement details" textarea value={announcementForm.body} onChange={value => setAnnouncementForm({ ...announcementForm, body: value })} required/></div><label className="check"><input type="checkbox" checked={announcementForm.published} onChange={e => setAnnouncementForm({ ...announcementForm, published: e.target.checked })}/> Publish immediately</label><button className="primary">Publish announcement</button></form></section><h2>Manage announcements</h2>{news.map(item => <div className="panel rowitem" key={item.id}><div><b>{item.title}</b><p className="muted">{item.category} • {new Date(item.created_at).toLocaleDateString()}</p></div><button className="danger" onClick={() => remove("sasta_announcements", item.id)}>Delete</button></div>)}</>}
  </>;
}
export default App;
