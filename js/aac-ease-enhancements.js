/**
 * Amina AAC Studio — Ease-of-Use & Modern AAC Device Enhancements
 * 1. Tap-to-Speak Whole Sentence Strip + Word-by-Word Karaoke Highlighting
 * 2. Auto-Clear After Speak (starts fresh sentence cleanly on next tap)
 * 3. Auto-Return Home After Fringe Selection + Always-Reachable HOME Anchor
 * 4. Full-Screen Partner View / Flip-to-Show Billboard (180° Table Flip)
 * 5. Easy Kid Mode (Ages 3+ Enlarged Tiles & Decluttered Strip)
 * 6. Interactive "Where Does It Hurt?" Visual Pain & Severity Check-In
 * 7. Recent Spoken History Drawer (1-Tap Replay of Last 15 Sentences)
 */

(function () {
  "use strict";

  const PREFS_KEY = "AMINA_EASE_PREFS_V1";
  const HISTORY_KEY = "AMINA_RECENT_HISTORY_V1";

  const PAIN_SPOTS = [
    { id: "head", label: "Head", icon: "🤕", phrase: "head" },
    { id: "tummy", label: "Tummy", icon: "🤢", phrase: "tummy" },
    { id: "throat", label: "Throat", icon: "🗣️", phrase: "throat" },
    { id: "ear", label: "Ear", icon: "👂", phrase: "ear" },
    { id: "tooth", label: "Tooth / Mouth", icon: "🦷", phrase: "mouth" },
    { id: "arm", label: "Arm / Hand", icon: "💪", phrase: "arm" },
    { id: "leg", label: "Leg / Foot", icon: "🦵", phrase: "leg" },
    { id: "chest", label: "Chest / Heart", icon: "❤️", phrase: "chest" }
  ];

  const CORE_BOARD_IDS = new Set(["core_master", "core_starter", "board_favorites"]);

  class AacEaseEnhancements {
    constructor() {
      this.prefs = this.loadPrefs();
      this.history = this.loadHistory();
      this.justSpokeSentence = false;
      this.billboardFlipped = false;
      this.painSeverity = "a lot"; // "a little" | "some" | "a lot"
      this.karaokeTimers = [];

      this.applyEasyModeClass();
      this.injectControlsAndModals();
      this.hookIntoApp();
    }

    loadPrefs() {
      try {
        const saved = localStorage.getItem(PREFS_KEY);
        if (saved) return { easyKidMode: false, autoClearAfterSpeak: true, autoReturnHome: true, ...JSON.parse(saved) };
      } catch (_) {}
      return {
        easyKidMode: false,
        autoClearAfterSpeak: true,
        autoReturnHome: true
      };
    }

    savePrefs() {
      try {
        localStorage.setItem(PREFS_KEY, JSON.stringify(this.prefs));
      } catch (_) {}
    }

    loadHistory() {
      try {
        const saved = localStorage.getItem(HISTORY_KEY);
        if (saved) return JSON.parse(saved);
      } catch (_) {}
      return [];
    }

    saveHistory() {
      try {
        localStorage.setItem(HISTORY_KEY, JSON.stringify(this.history.slice(0, 15)));
      } catch (_) {}
    }

    recordSpokenHistory(text, chips = []) {
      const clean = (text || "").trim();
      if (!clean) return;
      // Avoid immediate duplicate at top
      if (this.history.length > 0 && this.history[0].text.toLowerCase() === clean.toLowerCase()) {
        this.history[0].time = Date.now();
      } else {
        this.history.unshift({
          id: "hist_" + Date.now(),
          text: clean,
          time: Date.now(),
          chips: chips && chips.length ? JSON.parse(JSON.stringify(chips)) : null
        });
      }
      if (this.history.length > 15) this.history = this.history.slice(0, 15);
      this.saveHistory();
    }

    applyEasyModeClass() {
      document.body.classList.toggle("easy-kid-mode", !!this.prefs.easyKidMode);
      const btn = document.getElementById("btn-toggle-easy-mode");
      if (btn) {
        btn.classList.toggle("easy-mode-active", !!this.prefs.easyKidMode);
        const span = btn.querySelector("span");
        if (span) span.textContent = this.prefs.easyKidMode ? "Easy: ON" : "Easy Mode";
      }
    }

    injectControlsAndModals() {
      // 1. Add "Easy Mode" toggle button right in the header actions (before Menu)
      const headerActions = document.querySelector(".header-actions");
      const openMenuBtn = document.getElementById("btn-open-menu");
      if (headerActions && !document.getElementById("btn-toggle-easy-mode")) {
        const easyBtn = document.createElement("button");
        easyBtn.id = "btn-toggle-easy-mode";
        easyBtn.className = `header-btn ${this.prefs.easyKidMode ? "easy-mode-active" : ""}`;
        easyBtn.title = "Toggle Easy Kid Mode (Larger tiles, simpler controls for ages 3+)";
        easyBtn.innerHTML = `
          <svg class="ui-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="M8 14s1.5 2 4 2 4-2 4-2"/><line x1="9" y1="9" x2="9.01" y2="9"/><line x1="15" y1="9" x2="15.01" y2="9"/></svg>
          <span>${this.prefs.easyKidMode ? "Easy: ON" : "Easy Mode"}</span>
        `;
        easyBtn.addEventListener("click", () => {
          this.prefs.easyKidMode = !this.prefs.easyKidMode;
          this.savePrefs();
          this.applyEasyModeClass();
          if (window.aacAudio) {
            window.aacAudio.playTap();
            window.aacAudio.speak(this.prefs.easyKidMode ? "Easy mode on." : "Full studio mode on.");
          }
        });
        if (openMenuBtn) headerActions.insertBefore(easyBtn, openMenuBtn);
        else headerActions.appendChild(easyBtn);
      }

      // 2. Add "Show Big" (Partner Billboard) + "Recent" buttons to Sentence Strip controls
      const stripControls = document.querySelector(".strip-controls");
      const btnSpeak = document.getElementById("btn-speak-sentence");
      if (stripControls && !document.getElementById("btn-show-big-billboard")) {
        const showBigBtn = document.createElement("button");
        showBigBtn.id = "btn-show-big-billboard";
        showBigBtn.className = "strip-btn btn-show-big";
        showBigBtn.title = "Show sentence full-screen in giant text (with 180° flip for partner across table)";
        showBigBtn.innerHTML = `
          <svg class="ui-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 3 21 3 21 9"/><polyline points="9 21 3 21 3 15"/><line x1="21" y1="3" x2="14" y2="10"/><line x1="3" y1="21" x2="10" y2="14"/></svg>
          <span>Show Big</span>
        `;
        showBigBtn.addEventListener("click", () => this.openPartnerBillboard());
        if (btnSpeak && btnSpeak.nextSibling) {
          stripControls.insertBefore(showBigBtn, btnSpeak.nextSibling);
        } else {
          stripControls.appendChild(showBigBtn);
        }
      }

      if (stripControls && !document.getElementById("btn-open-recent-history")) {
        const recentBtn = document.createElement("button");
        recentBtn.id = "btn-open-recent-history";
        recentBtn.className = "strip-btn";
        recentBtn.title = "Replay recent spoken sentences & ease-of-use toggles";
        recentBtn.innerHTML = `
          <svg class="ui-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>
          <span>Recent</span>
        `;
        recentBtn.addEventListener("click", () => this.openHistoryModal());
        stripControls.appendChild(recentBtn);
      }

      // 3. Inject Full-Screen Partner View / Flip-to-Show Billboard
      if (!document.getElementById("partner-billboard-backdrop")) {
        const bb = document.createElement("div");
        bb.id = "partner-billboard-backdrop";
        bb.className = "partner-billboard-backdrop";
        bb.setAttribute("role", "dialog");
        bb.setAttribute("aria-modal", "true");
        bb.innerHTML = `
          <div class="partner-billboard-toolbar">
            <span class="yesno-badge">Partner Display · Large Print</span>
            <button class="billboard-btn" id="btn-close-billboard">Close &times;</button>
          </div>
          <div class="partner-billboard-stage" id="partner-billboard-stage">
            <div class="partner-billboard-icons" id="partner-billboard-icons"></div>
            <div class="partner-billboard-text" id="partner-billboard-text">Tap symbols to build a message</div>
          </div>
          <div class="partner-billboard-actions">
            <button class="billboard-btn primary" id="btn-billboard-speak">
              <svg class="ui-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/></svg>
              <span>Speak Aloud</span>
            </button>
            <button class="billboard-btn" id="btn-billboard-flip">
              <svg class="ui-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="17 1 21 5 17 9"/><path d="M3 11V9a4 4 0 0 1 4-4h14"/><polyline points="7 23 3 19 7 15"/><path d="M21 13v2a4 4 0 0 1-4 4H3"/></svg>
              <span>Flip 180° (Across Table)</span>
            </button>
            <button class="billboard-btn" id="btn-billboard-yesno">
              <span>Ask YES / NO?</span>
            </button>
          </div>
        `;
        document.body.appendChild(bb);

        document.getElementById("btn-close-billboard").addEventListener("click", () => {
          bb.classList.remove("open");
        });
        document.getElementById("btn-billboard-speak").addEventListener("click", () => {
          const text = document.getElementById("partner-billboard-text")?.textContent || "";
          if (text && window.aacAudio) window.aacAudio.speak(text);
        });
        document.getElementById("btn-billboard-flip").addEventListener("click", () => {
          this.billboardFlipped = !this.billboardFlipped;
          document.getElementById("partner-billboard-stage")?.classList.toggle("flipped-180", this.billboardFlipped);
        });
        document.getElementById("btn-billboard-yesno").addEventListener("click", () => {
          const text = document.getElementById("partner-billboard-text")?.textContent || "";
          bb.classList.remove("open");
          if (window.aacPowerFeatures) {
            const q = text.endsWith("?") ? text : text + "?";
            window.aacPowerFeatures.openYesNoPrompt(q, true);
          }
        });
      }

      // 4. Inject Interactive Pain & Body Check-In Modal
      if (!document.getElementById("pain-checkin-modal")) {
        const painModal = document.createElement("div");
        painModal.id = "pain-checkin-modal";
        painModal.className = "modal-backdrop";
        painModal.style.display = "none";
        painModal.style.zIndex = "9650";
        painModal.innerHTML = `
          <div class="modal-card" style="max-width:660px; width:95vw;">
            <div class="modal-header">
              <div>
                <h3 class="modal-title" style="margin:0;">Where Does It Hurt?</h3>
                <p style="margin:2px 0 0; font-size:0.8rem; color:var(--gh-text-secondary);">Pick how much it hurts, then tap the body part to speak aloud.</p>
              </div>
              <button class="modal-close-btn" id="btn-close-pain">&times;</button>
            </div>
            <div style="padding-top:10px;">
              <div class="pain-severity-row" id="pain-severity-row">
                <button class="pain-sev-btn" data-sev="a little">
                  <span style="font-size:1.6rem;">😕</span><span>A Little</span>
                </button>
                <button class="pain-sev-btn" data-sev="some">
                  <span style="font-size:1.6rem;">😣</span><span>Medium</span>
                </button>
                <button class="pain-sev-btn active-high" data-sev="a lot">
                  <span style="font-size:1.6rem;">😭</span><span>A Lot</span>
                </button>
              </div>
              <div class="pain-body-grid" id="pain-body-grid"></div>
            </div>
          </div>
        `;
        document.body.appendChild(painModal);

        document.getElementById("btn-close-pain").addEventListener("click", () => {
          painModal.style.display = "none";
        });
        painModal.addEventListener("click", (e) => {
          if (e.target === painModal) painModal.style.display = "none";
        });

        const sevBtns = painModal.querySelectorAll(".pain-sev-btn");
        sevBtns.forEach((b) => {
          b.addEventListener("click", () => {
            this.painSeverity = b.getAttribute("data-sev");
            sevBtns.forEach((x) => x.classList.remove("active-mild", "active-medium", "active-high"));
            if (this.painSeverity === "a little") b.classList.add("active-mild");
            else if (this.painSeverity === "some") b.classList.add("active-medium");
            else b.classList.add("active-high");
          });
        });

        const bodyGrid = document.getElementById("pain-body-grid");
        PAIN_SPOTS.forEach((spot) => {
          const btn = document.createElement("button");
          btn.className = "pain-spot-btn";
          btn.innerHTML = `<span style="font-size:2rem;">${spot.icon}</span><span>${spot.label}</span>`;
          btn.addEventListener("click", () => {
            const msg = `My ${spot.phrase} hurts ${this.painSeverity}!`;
            if (window.aacAudio) {
              window.aacAudio.hapticPulse(35);
              window.aacAudio.speak(msg);
            }
            if (window.aacApp) {
              window.aacApp.sentenceStrip = [{
                id: "pain_" + Date.now(),
                label: `${spot.label.toUpperCase()} HURTS`,
                speech: msg,
                icon: spot.icon,
                category: "social"
              }];
              window.aacApp.renderSentenceStrip();
            }
            this.recordSpokenHistory(msg);
            painModal.style.display = "none";
          });
          bodyGrid.appendChild(btn);
        });
      }

      // 5. Inject Recent History & Ease-of-Use Preferences Modal
      if (!document.getElementById("recent-history-modal")) {
        const histModal = document.createElement("div");
        histModal.id = "recent-history-modal";
        histModal.className = "modal-backdrop";
        histModal.style.display = "none";
        histModal.style.zIndex = "9640";
        histModal.innerHTML = `
          <div class="modal-card" style="max-width:680px; width:95vw;">
            <div class="modal-header">
              <div>
                <h3 class="modal-title" style="margin:0;">Recent Spoken Messages &amp; Ease Settings</h3>
                <p style="margin:2px 0 0; font-size:0.78rem; color:var(--gh-text-secondary);">Tap any recent message to repeat it instantly or load it back into the strip.</p>
              </div>
              <button class="modal-close-btn" id="btn-close-history">&times;</button>
            </div>
            <div style="display:flex; flex-direction:column; gap:12px; padding-top:10px;">
              <div class="ease-toggles-bar">
                <label class="ease-toggle-label">
                  <input type="checkbox" id="chk-auto-clear" ${this.prefs.autoClearAfterSpeak ? "checked" : ""}>
                  Auto-clear strip on next word after Speak
                </label>
                <label class="ease-toggle-label">
                  <input type="checkbox" id="chk-auto-home" ${this.prefs.autoReturnHome ? "checked" : ""}>
                  Auto-return Home after picking folder word
                </label>
                <label class="ease-toggle-label">
                  <input type="checkbox" id="chk-easy-kid" ${this.prefs.easyKidMode ? "checked" : ""}>
                  Easy Kid Mode (Ages 3+)
                </label>
                <label class="ease-toggle-label">
                  <input type="checkbox" id="chk-auditory-scan" ${this.prefs.auditoryScanPreview ? "checked" : ""}>
                  Auditory Scan Preview (2-Switch: Tab/Right to Step, Enter/Space to Select)
                </label>
              </div>
              <div class="history-list" id="recent-history-list"></div>
              <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; padding-top:6px; border-top:1px solid var(--gh-border-muted);">
                <div style="display:flex; gap:8px; flex-wrap:wrap;">
                  <button class="header-btn accent-btn" id="btn-export-full-backup" style="font-size:0.78rem;">Export Full Backup (.json)</button>
                  <button class="header-btn" id="btn-import-full-backup" style="font-size:0.78rem;">Restore Backup</button>
                  <input type="file" id="input-restore-backup-file" accept=".json,application/json" style="display:none;">
                </div>
                <button class="header-btn" id="btn-clear-history" style="font-size:0.78rem;">Clear History</button>
              </div>
            </div>
          </div>
        `;
        document.body.appendChild(histModal);

        document.getElementById("btn-close-history").addEventListener("click", () => {
          histModal.style.display = "none";
        });
        histModal.addEventListener("click", (e) => {
          if (e.target === histModal) histModal.style.display = "none";
        });

        document.getElementById("chk-auto-clear").addEventListener("change", (e) => {
          this.prefs.autoClearAfterSpeak = e.target.checked;
          this.savePrefs();
        });
        document.getElementById("chk-auto-home").addEventListener("change", (e) => {
          this.prefs.autoReturnHome = e.target.checked;
          this.savePrefs();
        });
        document.getElementById("chk-easy-kid").addEventListener("change", (e) => {
          this.prefs.easyKidMode = e.target.checked;
          this.savePrefs();
          this.applyEasyModeClass();
        });
        document.getElementById("chk-auditory-scan").addEventListener("change", (e) => {
          this.prefs.auditoryScanPreview = e.target.checked;
          this.savePrefs();
          if (window.aacApp && window.aacApp.switchScanning) {
            window.aacApp.switchScanning.auditoryPreview = e.target.checked;
          }
        });
        document.getElementById("btn-export-full-backup").addEventListener("click", () => this.exportFullBackup());
        document.getElementById("btn-import-full-backup").addEventListener("click", () => {
          document.getElementById("input-restore-backup-file")?.click();
        });
        document.getElementById("input-restore-backup-file").addEventListener("change", (e) => this.importFullBackup(e));
        document.getElementById("btn-clear-history").addEventListener("click", () => {
          this.history = [];
          this.saveHistory();
          this.renderHistoryList();
        });

        // 2-Switch Step Scanning Keyboard Support (Switch 1 = Tab/ArrowRight, Switch 2 = Enter/Space)
        window.addEventListener("keydown", (e) => {
          if (!window.aacApp || window.aacApp.activeTab !== "aac") return;
          if (document.activeElement && ["INPUT", "TEXTAREA", "SELECT"].includes(document.activeElement.tagName)) return;
          if (document.getElementById("yesno-prompt-backdrop")?.classList.contains("open")) return;
          if (window.aacApp.switchScanning && window.aacApp.switchScanning.enabled) {
            if (e.key === "ArrowRight") {
              e.preventDefault();
              window.aacApp.stepSwitchScanForward();
            } else if (e.key === "Enter") {
              e.preventDefault();
              window.aacApp.handleSwitchActivation();
            }
          }
        });
      }
    }

    openPartnerBillboard() {
      const bb = document.getElementById("partner-billboard-backdrop");
      const iconsEl = document.getElementById("partner-billboard-icons");
      const textEl = document.getElementById("partner-billboard-text");
      if (!bb || !textEl) return;

      const strip = window.aacApp ? window.aacApp.sentenceStrip : [];
      if (strip.length > 0) {
        const text = strip.map((c) => c.speech || c.label).join(" ");
        const icons = strip.map((c) => c.icon || "").filter(Boolean).slice(0, 6).join(" ");
        iconsEl.textContent = icons;
        textEl.textContent = text;
        if (window.aacAudio) window.aacAudio.speak(text);
      } else if (this.history.length > 0) {
        iconsEl.textContent = "💬";
        textEl.textContent = this.history[0].text;
      } else {
        iconsEl.textContent = "👋";
        textEl.textContent = "Hello! I use this device to communicate.";
      }

      this.billboardFlipped = false;
      document.getElementById("partner-billboard-stage")?.classList.remove("flipped-180");
      bb.classList.add("open");
    }

    openPainModal() {
      const m = document.getElementById("pain-checkin-modal");
      if (m) m.style.display = "flex";
    }

    openHistoryModal() {
      const m = document.getElementById("recent-history-modal");
      if (!m) return;
      document.getElementById("chk-easy-kid").checked = !!this.prefs.easyKidMode;
      const aud = document.getElementById("chk-auditory-scan");
      if (aud) aud.checked = !!this.prefs.auditoryScanPreview;
      this.renderHistoryList();
      m.style.display = "flex";
    }

    exportFullBackup() {
      const keys = [
        "AMINA_AAC_BOARDS_V1",
        "AMINA_FAVORITES_DATA_V1",
        "AMINA_FOOD_WHEELS_V2",
        "AMINA_VISUAL_ROUTINE_V1",
        "AMINA_TABLET_SETTINGS",
        "amina_aac_voice_settings_v1",
        "AMINA_PROGRESSIVE_MASK_STAGE",
        "AMINA_AUTO_YESNO_ENABLED",
        PREFS_KEY,
        HISTORY_KEY
      ];
      const payload = {
        format: "amina-aac-full-backup-v1",
        exportedAt: new Date().toISOString(),
        data: {}
      };
      keys.forEach((k) => {
        const val = localStorage.getItem(k);
        if (val !== null) payload.data[k] = val;
      });
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `amina_aac_backup_${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      if (window.aacApp && typeof window.aacApp.showToast === "function") {
        window.aacApp.showToast("Full AAC profile backup downloaded!", "success");
      }
    }

    importFullBackup(event) {
      const file = event.target?.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const parsed = JSON.parse(String(reader.result || "{}"));
          if (!parsed || parsed.format !== "amina-aac-full-backup-v1" || !parsed.data) {
            throw new Error("Unrecognized backup file format");
          }
          Object.entries(parsed.data).forEach(([k, v]) => {
            if (typeof v === "string") localStorage.setItem(k, v);
          });
          if (window.aacApp && typeof window.aacApp.showToast === "function") {
            window.aacApp.showToast("Backup restored! Reloading board...", "success");
          }
          setTimeout(() => window.location.reload(), 700);
        } catch (err) {
          if (window.aacApp && typeof window.aacApp.showToast === "function") {
            window.aacApp.showToast("Could not restore backup: " + err.message, "error");
          }
        }
      };
      reader.readAsText(file);
    }

    renderHistoryList() {
      const list = document.getElementById("recent-history-list");
      if (!list) return;

      if (this.history.length === 0) {
        list.innerHTML = `<div style="padding:18px; text-align:center; color:var(--gh-text-secondary); font-size:0.86rem;">Spoken sentences will appear here for 1-tap replay.</div>`;
        return;
      }

      list.innerHTML = "";
      this.history.forEach((item) => {
        const row = document.createElement("div");
        row.className = "history-item-row";
        const timeStr = new Date(item.time).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
        row.innerHTML = `
          <div class="history-item-text">
            <div>"${item.text}"</div>
            <div class="history-item-meta">${timeStr}</div>
          </div>
          <div style="display:flex; gap:6px;">
            <button class="header-btn accent-btn btn-hist-speak" style="padding:5px 10px; font-size:0.76rem;">Speak</button>
            <button class="header-btn btn-hist-show" style="padding:5px 10px; font-size:0.76rem;">Show Big</button>
          </div>
        `;
        row.querySelector(".history-item-text").addEventListener("click", () => {
          if (window.aacAudio) window.aacAudio.speak(item.text);
        });
        row.querySelector(".btn-hist-speak").addEventListener("click", () => {
          if (window.aacAudio) window.aacAudio.speak(item.text);
        });
        row.querySelector(".btn-hist-show").addEventListener("click", () => {
          if (window.aacApp) {
            window.aacApp.sentenceStrip = item.chips
              ? JSON.parse(JSON.stringify(item.chips))
              : [{ id: "h_" + Date.now(), label: item.text.toUpperCase(), speech: item.text, icon: "💬", category: "social" }];
            window.aacApp.renderSentenceStrip();
          }
          document.getElementById("recent-history-modal").style.display = "none";
          this.openPartnerBillboard();
        });
        list.appendChild(row);
      });
    }

    runKaraokeHighlight() {
      this.karaokeTimers.forEach((t) => clearTimeout(t));
      this.karaokeTimers = [];

      const display = document.getElementById("sentence-display");
      if (!display) return;
      const chips = Array.from(display.querySelectorAll(".strip-chip"));
      if (chips.length === 0) return;

      display.classList.add("is-speaking-strip");
      let offsetMs = 0;
      chips.forEach((chipEl) => {
        const wordLen = (chipEl.textContent || "").trim().length;
        const durMs = Math.max(320, Math.min(820, wordLen * 70));
        const tOn = setTimeout(() => {
          chips.forEach((c) => c.classList.remove("karaoke-active"));
          chipEl.classList.add("karaoke-active");
          chipEl.scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" });
        }, offsetMs);
        this.karaokeTimers.push(tOn);
        offsetMs += durMs;
      });

      const tDone = setTimeout(() => {
        chips.forEach((c) => c.classList.remove("karaoke-active"));
        display.classList.remove("is-speaking-strip");
      }, offsetMs + 220);
      this.karaokeTimers.push(tDone);
    }

    injectHomeAnchorInCategoryNav() {
      const nav = document.getElementById("category-nav");
      if (!nav || !window.aacApp) return;
      if (!CORE_BOARD_IDS.has(window.aacApp.currentBoardId) && !nav.querySelector(".cat-home-anchor")) {
        const homeBtn = document.createElement("button");
        homeBtn.className = "cat-home-anchor";
        homeBtn.title = "Return to Home Core Board";
        homeBtn.innerHTML = `
          <svg class="ui-icon" style="width:15px;height:15px;" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/></svg>
          <span>HOME</span>
        `;
        homeBtn.addEventListener("click", () => {
          window.aacApp.navigateToBoard("core_master");
        });
        nav.insertBefore(homeBtn, nav.firstChild);
      }
    }

    hookIntoApp() {
      const attach = () => {
        const app = window.aacApp;
        if (!app || app._easeEnhancementsHooked) return;
        app._easeEnhancementsHooked = true;

        // 1. Tap anywhere on Sentence Display background -> speak entire sentence!
        const sentenceDisplay = document.getElementById("sentence-display");
        if (sentenceDisplay) {
          sentenceDisplay.title = "Tap anywhere here to speak the full sentence aloud";
          sentenceDisplay.addEventListener("click", (e) => {
            if (e.target.closest(".strip-chip")) return; // single-chip tap still speaks chip
            if (app.sentenceStrip.length > 0) {
              app.speakSentence();
            }
          });
        }

        // 2. Upgrade HURTS button on emergency dock to also open "Where Does It Hurt?" visual picker
        const painDockBtn = document.querySelector("#emergency-quick-dock .emerg-pain");
        if (painDockBtn) {
          painDockBtn.addEventListener("click", () => {
            this.openPainModal();
          });
        }

        // 3. Wrap speakSentence -> Karaoke highlight + Recent History + Auto-Clear flag
        const origSpeak = app.speakSentence.bind(app);
        app.speakSentence = () => {
          if (app.sentenceStrip.length === 0) return;
          const fullText = app.sentenceStrip.map((c) => c.speech).join(" ").trim();
          this.recordSpokenHistory(fullText, app.sentenceStrip);
          this.runKaraokeHighlight();
          origSpeak();
          this.justSpokeSentence = true;
        };

        // 4. Wrap activateTile -> Auto-clear previous spoken sentence on next word + Auto-return Home from fringe boards
        const origActivate = app.activateTile.bind(app);
        app.activateTile = (tile) => {
          const isFolderOrAction = !!(tile && (tile.targetBoard || tile.action));
          if (!isFolderOrAction && this.justSpokeSentence && this.prefs.autoClearAfterSpeak) {
            app.lastClearedSentence = [...app.sentenceStrip];
            app.sentenceStrip = [];
            this.justSpokeSentence = false;
          }
          const boardBefore = app.currentBoardId;
          origActivate(tile);

          // Auto-return Home after selecting a fringe vocabulary item
          if (!isFolderOrAction && this.prefs.autoReturnHome && !CORE_BOARD_IDS.has(boardBefore)) {
            setTimeout(() => {
              if (app.activeTab === "aac" && app.currentBoardId === boardBefore) {
                app.navigateToBoard("core_master");
              }
            }, 460);
          }
        };

        // 5. Wrap renderCategoryNav -> show persistent HOME anchor when inside sub-boards
        const origRenderCat = app.renderCategoryNav.bind(app);
        app.renderCategoryNav = () => {
          origRenderCat();
          this.injectHomeAnchorInCategoryNav();
        };
        this.injectHomeAnchorInCategoryNav();
      };

      if (window.aacApp) {
        attach();
      } else {
        window.addEventListener("DOMContentLoaded", () => setTimeout(attach, 140));
        setTimeout(attach, 350);
      }
    }
  }

  window.addEventListener("DOMContentLoaded", () => {
    setTimeout(() => {
      window.aacEaseEnhancements = new AacEaseEnhancements();
    }, 90);
  });
})();
