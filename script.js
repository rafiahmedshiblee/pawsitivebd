/* PawsitiveBD - Main JavaScript */

document.addEventListener("DOMContentLoaded", () => {
  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => document.querySelectorAll(sel);

  /* ---------- Helpers ---------- */
  const load = (key, fallback) => {
    try { return JSON.parse(localStorage.getItem(key)) ?? fallback; }
    catch { return fallback; }
  };
  const save = (key, value) => {
    try { localStorage.setItem(key, JSON.stringify(value)); return true; }
    catch { return false; }
  };
  // Stops typed text from being run as HTML
  const esc = (text) => String(text ?? "").replace(/[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  const toastBox = document.createElement("div");
  toastBox.className = "toast-box";
  toastBox.setAttribute("role", "status");
  document.body.appendChild(toastBox);
  const toast = (message) => {
    const t = document.createElement("div");
    t.className = "toast";
    t.textContent = message;
    toastBox.appendChild(t);
    setTimeout(() => t.remove(), 3500);
  };
  const goTo = (page) => setTimeout(() => { window.location.href = page; }, 1200);

  const reports = load("rescueReports", []);
  const userName = localStorage.getItem("userName");
  const severityLabel = { critical: "Critical 🔴", sick: "Sick 🟡", mild: "Mild 🟢" };

  /* ---------- 1. Same navbar on every page ---------- */
  const nav = $(".nav-container");
  if (nav) {
    const page = location.pathname.split("/").pop() || "index.html";
    const links = [
      ["index.html", "Home"], ["cases.html", "Rescue Cases"], ["adopt.html", "Adopt"],
      ["feeding.html", "Feeding Map"], ["dashboard.html", "Dashboard"], ["report.html", "Report Animal"]
    ];
    const account = userName
      ? ["profile.html", `Hi, ${userName.split(" ")[0]}`]
      : ["login.html", "Login"];

    nav.innerHTML = `
      <a href="index.html" class="logo">🐾 PawsitiveBD</a>
      <button class="menu-toggle" aria-label="Open menu" aria-expanded="false">☰</button>
      <ul class="nav-links">
        ${links.map(([href, label]) =>
          `<li><a href="${href}" class="${page === href ? "active" : ""}">${label}</a></li>`).join("")}
        <li><a href="${account[0]}" class="btn-login">${esc(account[1])}</a></li>
      </ul>`;

    const toggle = nav.querySelector(".menu-toggle");
    toggle.addEventListener("click", () => {
      const open = nav.querySelector(".nav-links").classList.toggle("open");
      toggle.setAttribute("aria-expanded", open);
    });
  }

  /* ---------- 2. Search & filters (adopt.html) ---------- */
  const search = $("#adopt-search");
  const speciesFilter = $("#filter-species");
  const vaccineFilter = $("#filter-vaccine");
  if (search) {
    const cards = $$(".grid .card");
    const speciesWords = {
      cat: /\b(cat|kitten|ragdoll|persian|siamese)\b/,
      dog: /\b(dog|puppy|rottweiler|beagle|husky|labrador|pomeranian)\b/
    };
    const empty = document.createElement("p");
    empty.textContent = "🐾 No pets match your search. Try another filter.";
    empty.hidden = true;
    $(".grid").after(empty);

    const filterCards = () => {
      const query = search.value.toLowerCase().trim();
      const species = speciesFilter.value;
      const vaccine = vaccineFilter.value;
      let shown = 0;
      cards.forEach((card) => {
        const text = card.textContent.toLowerCase().replace(/\s+/g, " ");
        const match = text.includes(query)
          && (species === "all" || speciesWords[species].test(text))
          && (vaccine === "all" || text.includes(`vaccinated: ${vaccine}`));
        card.hidden = !match;
        if (match) shown++;
      });
      empty.hidden = shown > 0;
    };
    search.addEventListener("input", filterCards);
    speciesFilter.addEventListener("change", filterCards);
    vaccineFilter.addEventListener("change", filterCards);
  }

  /* ---------- 3. Register & login (demo only, not secure) ---------- */
  $("#register-form")?.addEventListener("submit", (e) => {
    e.preventDefault();
    save("pawsAccount", { name: $("#fullname").value.trim(), email: $("#email").value.trim() });
    toast("Account created! Please log in.");
    goTo("login.html");
  });

  $("#login-form")?.addEventListener("submit", (e) => {
    e.preventDefault();
    const email = $("#email").value.trim();
    const account = load("pawsAccount", null);
    const name = account && account.email === email ? account.name : email.split("@")[0];
    localStorage.setItem("userName", name);
    localStorage.setItem("userEmail", email);
    toast(`Welcome, ${name}!`);
    goTo("index.html");
  });

  /* ---------- 4. Report form (photo is shrunk before saving) ---------- */
  const shrinkImage = (file) => new Promise((resolve) => {
    if (!file) return resolve("");
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, 800 / img.width);
      const canvas = document.createElement("canvas");
      canvas.width = img.width * scale;
      canvas.height = img.height * scale;
      canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url);
      resolve(canvas.toDataURL("image/jpeg", 0.7));
    };
    img.onerror = () => resolve("");
    img.src = url;
  });

  const reportForm = $("#report-form");
  reportForm?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const button = reportForm.querySelector("[type='submit']");
    button.disabled = true;

    reports.push({
      id: Date.now(),
      species: $("#species").value,
      severity: $("#severity").value,
      location: $("#location").value.trim(),
      description: $("#description").value.trim(),
      image: await shrinkImage($("#photo").files[0]),
      status: "Reported 🔴"
    });

    if (save("rescueReports", reports)) {
      toast("Rescue report submitted!");
      goTo("dashboard.html");
    } else {
      reports.pop();
      button.disabled = false;
      toast("Storage is full. Try again without a photo.");
    }
  });

  $("#demo-fill-btn")?.addEventListener("click", () => {
    $("#species").value = "dog";
    $("#severity").value = "critical";
    $("#location").value = "Sector 11, Uttara, Dhaka";
    $("#description").value = "Stray puppy trapped near drainage pipe with a wounded hind leg, unable to stand.";
    toast("Demo data loaded ✅");
  });

  /* ---------- 5. Adoption requests (remembered after refresh) ---------- */
  const requested = load("adoptRequests", []);
  $$(".card .btn-primary").forEach((btn) => {
    if (btn.textContent.trim() !== "Request Adoption") return;
    const pet = btn.closest(".card-content").querySelector("h3").textContent.trim();
    const markDone = () => { btn.textContent = "Requested ✅"; btn.disabled = true; };
    if (requested.includes(pet)) markDone();
    btn.addEventListener("click", () => {
      requested.push(pet);
      save("adoptRequests", requested);
      markDone();
      toast(`Adoption request saved for ${pet} 🐾`);
    });
  });

  /* ---------- 6. Case details popup (notes saved per case) ---------- */
  const modal = $("#case-modal");
  if (modal) {
    const box = $("#modal-comments");
    const input = $("#modal-comment-input");
    const defaultNotes = box.innerHTML;
    const notes = load("caseNotes", {});
    let currentKey = "";

       const addNote = (note) => {
      const p = document.createElement("p");
      p.style.cssText = "background:#f1f8e9; padding:0.5rem; border-radius:8px; margin-bottom:0.4rem; display:flex; justify-content:space-between; gap:0.5rem;";
      p.innerHTML = `<span><strong>${esc(note.author)}:</strong> ${esc(note.text)}</span>`;

      const del = document.createElement("button");
      del.type = "button";
      del.textContent = "✕";
      del.title = "Delete note";
      del.setAttribute("aria-label", "Delete note");
      del.style.cssText = "background:none; border:0; color:#c62828; cursor:pointer; font-weight:bold;";
      del.addEventListener("click", () => {
        notes[currentKey].splice(notes[currentKey].indexOf(note), 1);
        save("caseNotes", notes);
        p.remove();
        toast("Note deleted");
      });

      p.appendChild(del);
      box.appendChild(p);
    };
    const close = () => { modal.style.display = "none"; };

    document.addEventListener("click", (e) => {
      const btn = e.target.closest(".view-case-btn");
      if (!btn) return;
      const card = btn.closest(".card");
      const title = card.querySelector("h3").textContent;
      const [loc, , status, desc] = card.querySelectorAll("p");
      currentKey = title;

      $("#modal-title").textContent = title;
      $("#modal-location").innerHTML = loc.innerHTML;
      $("#modal-status").innerHTML = status.innerHTML;
      $("#modal-desc").textContent = desc.textContent;
      $("#modal-timeline-status").textContent = status.textContent.replace("Status:", "").trim();

      box.innerHTML = defaultNotes;
      (notes[currentKey] || []).forEach(addNote);
      input.value = "";
      modal.style.display = "flex";
    });

    const postNote = () => {
      const text = input.value.trim();
      if (!text) return;
      const note = { author: userName || "Volunteer", text };
      (notes[currentKey] ||= []).push(note);
      save("caseNotes", notes);
      addNote(note);
      input.value = "";
    };
    $("#modal-comment-btn").addEventListener("click", postNote);
    input.addEventListener("keydown", (e) => { if (e.key === "Enter") postNote(); });
    $("#close-modal").addEventListener("click", close);
    modal.addEventListener("click", (e) => { if (e.target === modal) close(); });
    document.addEventListener("keydown", (e) => { if (e.key === "Escape") close(); });
  }

  /* ---------- 7. Dashboard ---------- */
  const dash = $("#dashboard-cases");
  if (dash) {
    const statuses = ["Reported 🔴", "Accepted 🟠", "Rescued 🟡", "Under Treatment 🔵",
                      "Recovered 🟢", "Fostered/Adopted 🏡", "Closed ✅"];
    dash.innerHTML = reports.length ? "" :
      "<p>No reports in the queue. Submit one on Report Animal to manage it here.</p>";

    reports.forEach((r, i) => {
      const card = document.createElement("div");
      card.className = "card";
      card.innerHTML = `
        <div class="card-content">
          <h3>Case #${i + 1}: ${esc(r.species.toUpperCase())}</h3>
          <p><strong>Location:</strong> ${esc(r.location)}</p>
          <p><strong>Current Status:</strong> <span class="status-text">${esc(r.status)}</span></p>
          <label>Update stage:
            <select style="width:100%; padding:0.5rem; border-radius:8px;">
              ${statuses.map((s) => `<option ${r.status === s ? "selected" : ""}>${s}</option>`).join("")}
            </select>
          </label>
        </div>`;
      card.querySelector("select").addEventListener("change", (e) => {
        r.status = e.target.value;
        save("rescueReports", reports);
        card.querySelector(".status-text").textContent = r.status;
        toast(`Case #${i + 1} updated to ${r.status}`);
      });
      dash.appendChild(card);
    });

    $$(".verify-btn").forEach((btn) => btn.addEventListener("click", () => {
      btn.textContent = "Verified ✅";
      btn.disabled = true;
    }));
  }

  const log = $("#activity-log-container");
  if (log) {
    const addLog = (html) => {
      const p = document.createElement("p");
      p.style.cssText = "font-size:0.9rem; margin-bottom:0.5rem; border-bottom:1px solid #eee; padding-bottom:0.3rem;";
      p.innerHTML = html;
      log.prepend(p);
    };
    reports.forEach((r) => addLog(
      `🚨 <strong>Report:</strong> ${esc(r.species.toUpperCase())} in ${esc(r.location)} (${esc(r.status)})`));
    if (userName) addLog(`👤 <strong>Active session:</strong> ${esc(userName)}`);
  }

  /* ---------- 8. Profile ---------- */
  const profileName = $("#profile-name");
  if (profileName) {
    profileName.textContent = userName || "Guest";
    $("#profile-avatar").textContent = (userName || "G").charAt(0).toUpperCase();
    $("#profile-email").textContent = localStorage.getItem("userEmail") || "Not logged in";

    const list = $("#my-reports-list");
    reports.forEach((r) => {
      const item = document.createElement("div");
      item.style.cssText = "background:#fff; border-left:4px solid #ffb300; border-radius:10px; padding:1rem 1.2rem;";
      item.innerHTML = `
        <h4>${esc(r.species.toUpperCase())} - ${esc(r.location.split(",")[0])}</h4>
        <p><strong>Severity:</strong> ${severityLabel[r.severity] || esc(r.severity)} • <strong>Status:</strong> ${esc(r.status)}</p>
        <p>Submitted ${new Date(r.id).toLocaleDateString("en-GB")}: ${esc(r.description)}</p>`;
      list.prepend(item);
    });

    $("#logout-btn").addEventListener("click", () => {
      localStorage.removeItem("userName");
      localStorage.removeItem("userEmail");
      toast("You have been logged out.");
      goTo("login.html");
    });
  }

  $("#print-report-btn")?.addEventListener("click", () => window.print());

  /* ---------- 9. Counters, lazy images, scroll animation ---------- */
  const stat = $("#stat-reports");
  if (stat) {
    const target = 142 + reports.length;
    const start = performance.now();
    const step = (now) => {
      const progress = Math.min((now - start) / 1200, 1);
      stat.textContent = Math.round(target * progress) + (progress === 1 ? "+" : "");
      if (progress < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  $$(".card img").forEach((img) => { img.loading = "lazy"; img.decoding = "async"; });

  if ("IntersectionObserver" in window) {
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add("visible");
        observer.unobserve(entry.target);
      });
    }, { threshold: 0.1 });
    $$(".card, .section-title").forEach((el) => {
      el.classList.add("reveal");
      observer.observe(el);
    });
  }
});