/**
 * Amina AAC Studio — Power Features Engine
 * 1. Instant High-Contrast YES / NO Prompt Overlay (auto-triggers on "?" questions,
 *    "I want Whataburger?" / choice requests, Food Wheel picks, or 1-tap manual trigger)
 * 2. Live Next-Word Predictive Chip Ribbon (uses SmartFavoritesEngine bigrams)
 * 3. Persistent Emergency & Sensory Regulation Quick Bar (HELP, HURTS, BATHROOM, TOO LOUD, STOP)
 * 4. Now -> Next -> Then Visual Routine Scheduler for ages 3+ smooth transitions
 * 5. Caregiver "Partner Ask" quick question trigger
 */

(function () {
  "use strict";

  const ROUTINE_STORAGE_KEY = "AMINA_VISUAL_ROUTINE_V1";
  const AUTO_YESNO_KEY = "AMINA_AUTO_YESNO_ENABLED";

  const DEFAULT_ROUTINE = [
    { step: "NOW", label: "Phonics & Reading", icon: "📖", done: false },
    { step: "NEXT", label: "Dallas Cowboys Game", icon: "🏈", done: false },
    { step: "THEN", label: "Whataburger", icon: "🍔", done: false }
  ];

  const ROUTINE_PRESETS = [
    { label: "Phonics & Reading", icon: "📖" },
    { label: "AAC Talking", icon: "💬" },
    { label: "Whataburger", icon: "🍔" },
    { label: "Snack Time", icon: "🥨" },
    { label: "Dallas Cowboys", icon: "🏈" },
    { label: "Chance Invaders", icon: "👾" },
    { label: "Outside / Park", icon: "🌳" },
    { label: "Bath / Wash Up", icon: "🛁" },
    { label: "Quiet Break", icon: "🎧" },
    { label: "Bedtime", icon: "🌙" }
  ];

  class AacPowerFeatures {
    constructor() {
      this.autoYesNoEnabled = localStorage.getItem(AUTO_YESNO_KEY) !== "false";
      this.activePromptText = "";
      this.routine = this.loadRoutine();
      this.editingSlotIndex = 0;

      this.injectUI();
      this.hookIntoAacApp();
      this.bindKeyboardShortcuts();
    }

    loadRoutine() {
      try {
        const saved = localStorage.getItem(ROUTINE_STORAGE_KEY);
        if (saved) return JSON.parse(saved);
      } catch (_) {}
      return JSON.parse(JSON.stringify(DEFAULT_ROUTINE));
    }

    saveRoutine() {
      try {
        localStorage.setItem(ROUTINE_STORAGE_KEY, JSON.stringify(this.routine));
      } catch (_) {}
    }

    /**
     * Detect whether a spoken or built phrase should automatically pop up the
     * instant YES / NO response overlay (e.g., "I want Whataburger?", "Can I play?", "Do you want water?")
     */
    shouldTriggerYesNo(text) {
      if (!this.autoYesNoEnabled || !text) return false;
      const clean = text.trim();
      const lower = clean.toLowerCase();

      // Never trigger on plain yes/no answers or emergency distress alerts
      if (/^(yes|no|yeah|nope|nah|help|stop|wait|later|maybe|something else|all done)[!?.]*$/i.test(lower)) {
        return false;
      }
      if (lower.startsWith("yes,") || lower.startsWith("no,")) {
        return false;
      }

      // 1. Explicit question mark (e.g. "I want Whataburger?", "Can I play please?")
      if (clean.includes("?")) return true;

      // 2. Choice / request / question patterns
      const patterns = [
        /^i want\b/,
        /^do you want\b/,
        /^would you like\b/,
        /^can i\b/,
        /^may i\b/,
        /^could i\b/,
        /^are you\b/,
        /^is it\b/,
        /^ready for\b/,
        /^want some\b/,
        /^i would love\b/,
        /^let's go to\b/,
        /^go to\b/,
        /\bwhataburger\b/
      ];
      return patterns.some((rx) => rx.test(lower));
    }

    injectUI() {
      const appContainer = document.getElementById("app-container");
      const favRibbon = document.getElementById("favorites-ribbon");
      const mainViewport = document.querySelector(".main-viewport");

      // 1. Inject Smart Next-Word Prediction Ribbon right after Favorites Ribbon
      if (favRibbon && !document.getElementById("prediction-ribbon")) {
        const predRibbon = document.createElement("div");
        predRibbon.id = "prediction-ribbon";
        predRibbon.className = "prediction-ribbon-container";
        predRibbon.setAttribute("role", "region");
        predRibbon.setAttribute("aria-label", "Next word predictions");
        favRibbon.insertAdjacentElement("afterend", predRibbon);
      }

      // 2. Inject Persistent Emergency, Sensory & Quick-Action Dock at bottom of app
      if (appContainer && mainViewport && !document.getElementById("emergency-quick-dock")) {
        const dock = document.createElement("div");
        dock.id = "emergency-quick-dock";
        dock.className = "emergency-quick-dock";
        dock.setAttribute("role", "toolbar");
        dock.setAttribute("aria-label", "Emergency and quick communication bar");
        dock.innerHTML = `
          <div class="quick-dock-group">
            <button class="emerg-btn emerg-help" data-emerg-speak="I need help right now please!" title="Instant Help Alert">
              <svg class="ui-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
              <span>HELP</span>
            </button>
            <button class="emerg-btn emerg-pain" data-emerg-speak="Something hurts. I need you to check on me." title="Report Pain or Discomfort">
              <svg class="ui-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 12h-4l-3 9L9 3l-3 9H2"/></svg>
              <span>HURTS</span>
            </button>
            <button class="emerg-btn emerg-bathroom" data-emerg-speak="I need to use the bathroom please." title="Bathroom Request">
              <svg class="ui-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 6h6"/><path d="M12 6v14"/><circle cx="12" cy="3" r="1"/></svg>
              <span>BATHROOM</span>
            </button>
            <button class="emerg-btn emerg-sensory" data-emerg-speak="It is too loud for me. I need quiet or headphones." title="Sensory Overload: Too Loud">
              <svg class="ui-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="23" y1="9" x2="17" y2="15"/><line x1="17" y1="9" x2="23" y2="15"/></svg>
              <span>TOO LOUD</span>
            </button>
            <button class="emerg-btn emerg-stop" data-emerg-speak="Stop please. I need a break." title="Stop / Take a Break">
              <svg class="ui-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="6" y="6" width="12" height="12" rx="2"/></svg>
              <span>STOP / BREAK</span>
            </button>
          </div>
          <div class="quick-dock-group">
            <button class="emerg-btn emerg-yesno" id="btn-open-yesno-prompt" title="Open Instant Giant YES / NO Cards">
              <svg class="ui-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
              <span>YES / NO</span>
            </button>
            <button class="emerg-btn emerg-routine" id="btn-open-routine-modal" title="Open Now - Next - Then Visual Schedule">
              <svg class="ui-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>
              <span>NOW &amp; NEXT</span>
            </button>
          </div>
        `;
        mainViewport.insertAdjacentElement("afterend", dock);

        // Bind instant emergency buttons
        dock.querySelectorAll("[data-emerg-speak]").forEach((btn) => {
          btn.addEventListener("click", () => {
            const phrase = btn.getAttribute("data-emerg-speak");
            if (window.aacAudio) {
              window.aacAudio.hapticPulse(35);
              window.aacAudio.playSpeechPromptChime();
              window.aacAudio.speak(phrase);
            }
            if (window.aacApp) {
              window.aacApp.sessionLog.push({
                timestamp: new Date().toISOString(),
                tileId: "emerg_" + btn.innerText.trim().toLowerCase(),
                label: btn.innerText.trim(),
                category: "emergency",
                speech: phrase,
                boardId: window.aacApp.currentBoardId,
                touchMode: window.aacApp.touchMode,
                elapsedSec: Math.round((Date.now() - window.aacApp.sessionStartTime) / 1000)
              });
            }
          });
        });

        document.getElementById("btn-open-yesno-prompt").addEventListener("click", () => {
          const stripText = (window.aacApp && window.aacApp.sentenceStrip.length > 0)
            ? window.aacApp.sentenceStrip.map((c) => c.speech).join(" ") + "?"
            : "Ready to answer YES or NO?";
          this.openYesNoPrompt(stripText, false);
        });

        document.getElementById("btn-open-routine-modal").addEventListener("click", () => {
          this.openRoutineModal();
        });
      }

      // 3. Inject Instant YES / NO Prompt Modal
      if (!document.getElementById("yesno-prompt-backdrop")) {
        const yesNoEl = document.createElement("div");
        yesNoEl.id = "yesno-prompt-backdrop";
        yesNoEl.className = "yesno-prompt-backdrop";
        yesNoEl.setAttribute("role", "dialog");
        yesNoEl.setAttribute("aria-modal", "true");
        yesNoEl.setAttribute("aria-labelledby", "yesno-phrase-text");
        yesNoEl.innerHTML = `
          <div class="yesno-prompt-card">
            <div class="yesno-header-row">
              <span class="yesno-badge">
                <svg class="ui-icon" style="width:14px;height:14px;" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>
                Quick Response Prompt
              </span>
              <div style="display:flex; align-items:center; gap:10px;">
                <label style="display:inline-flex; align-items:center; gap:6px; font-size:0.78rem; color:var(--gh-text-secondary); cursor:pointer;">
                  <input type="checkbox" id="chk-auto-yesno" ${this.autoYesNoEnabled ? "checked" : ""} style="width:16px;height:16px;">
                  Auto-show on questions
                </label>
                <button class="modal-close-btn" id="btn-close-yesno" aria-label="Close Yes or No prompt">&times;</button>
              </div>
            </div>

            <div class="yesno-phrase-box">
              <div class="yesno-phrase-text" id="yesno-phrase-text">I want Whataburger?</div>
              <button class="yesno-repeat-btn" id="btn-yesno-repeat" title="Hear question again">
                <svg class="ui-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/></svg>
                <span>Repeat</span>
              </button>
            </div>

            <div class="yesno-choices-grid">
              <button class="yesno-mega-btn btn-yes" id="btn-mega-yes">
                <svg style="width:68px;height:68px;" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
                <span class="yesno-mega-label">YES</span>
                <span class="yesno-mega-sub">Tap for Yes</span>
              </button>
              <button class="yesno-mega-btn btn-no" id="btn-mega-no">
                <svg style="width:68px;height:68px;" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
                <span class="yesno-mega-label">NO</span>
                <span class="yesno-mega-sub">Tap for No</span>
              </button>
            </div>

            <div class="yesno-secondary-row">
              <button class="yesno-sub-btn" id="btn-yesno-later">WAIT / LATER</button>
              <button class="yesno-sub-btn" id="btn-yesno-other">SOMETHING ELSE</button>
              <button class="yesno-sub-btn" id="btn-yesno-dismiss">BACK TO BOARD</button>
            </div>

            <div class="partner-ask-row">
              <input type="text" class="partner-ask-input" id="partner-ask-input" placeholder="Caregiver Ask: e.g. Do you want Whataburger?" aria-label="Ask a custom yes or no question">
              <button class="header-btn" id="btn-partner-voice-ask" style="padding:8px 12px;" title="Speak a question with your microphone to display YES / NO cards">
                <svg class="ui-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" y1="19" x2="12" y2="22"/></svg>
                <span>Listen</span>
              </button>
              <button class="header-btn accent-btn" id="btn-partner-ask-go" style="padding:8px 16px;">Ask Now</button>
            </div>
          </div>
        `;
        document.body.appendChild(yesNoEl);

        document.getElementById("btn-close-yesno").addEventListener("click", () => this.closeYesNoPrompt());
        document.getElementById("btn-yesno-dismiss").addEventListener("click", () => this.closeYesNoPrompt());
        document.getElementById("chk-auto-yesno").addEventListener("change", (e) => {
          this.autoYesNoEnabled = e.target.checked;
          localStorage.setItem(AUTO_YESNO_KEY, String(this.autoYesNoEnabled));
        });

        document.getElementById("btn-yesno-repeat").addEventListener("click", () => {
          if (window.aacAudio && this.activePromptText) {
            window.aacAudio.speak(this.activePromptText);
          }
        });

        document.getElementById("btn-mega-yes").addEventListener("click", (e) => {
          this.handleYesNoAnswer("YES", "Yes!", "✅", e.currentTarget);
        });
        document.getElementById("btn-mega-no").addEventListener("click", (e) => {
          this.handleYesNoAnswer("NO", "No.", "❌", e.currentTarget);
        });
        document.getElementById("btn-yesno-later").addEventListener("click", (e) => {
          this.handleYesNoAnswer("WAIT / LATER", "Wait, maybe later.", "⏳", e.currentTarget);
        });
        document.getElementById("btn-yesno-other").addEventListener("click", (e) => {
          this.handleYesNoAnswer("SOMETHING ELSE", "I want something else please.", "🔄", e.currentTarget);
        });

        const askGo = () => {
          const input = document.getElementById("partner-ask-input");
          const q = (input.value || "").trim();
          if (!q) return;
          const formatted = q.endsWith("?") ? q : q + "?";
          input.value = "";
          this.openYesNoPrompt(formatted, true);
        };
        document.getElementById("btn-partner-ask-go").addEventListener("click", askGo);
        document.getElementById("partner-ask-input").addEventListener("keydown", (e) => {
          if (e.key === "Enter") askGo();
        });

        const voiceAskBtn = document.getElementById("btn-partner-voice-ask");
        if (voiceAskBtn) {
          voiceAskBtn.addEventListener("click", () => {
            const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
            if (!SpeechRec) {
              if (window.aacApp && typeof window.aacApp.showToast === "function") {
                window.aacApp.showToast("Voice listen requires Chrome/Edge mic permission — type your question instead.", "info");
              }
              return;
            }
            try {
              const rec = new SpeechRec();
              rec.lang = "en-US";
              rec.interimResults = false;
              rec.maxAlternatives = 1;
              voiceAskBtn.style.borderColor = "#f85149";
              voiceAskBtn.querySelector("span").textContent = "Listening...";
              rec.onresult = (ev) => {
                const spoken = ev.results?.[0]?.[0]?.transcript?.trim();
                if (spoken) {
                  const formatted = spoken.endsWith("?") ? spoken : spoken + "?";
                  this.openYesNoPrompt(formatted, false);
                }
              };
              rec.onerror = () => {
                if (window.aacApp && typeof window.aacApp.showToast === "function") {
                  window.aacApp.showToast("Could not hear question — try again or type it.", "error");
                }
              };
              rec.onend = () => {
                voiceAskBtn.style.borderColor = "";
                voiceAskBtn.querySelector("span").textContent = "Listen";
              };
              rec.start();
            } catch (_) {}
          });
        }

        yesNoEl.addEventListener("click", (e) => {
          if (e.target === yesNoEl) this.closeYesNoPrompt();
        });
      }

      // 4. Inject Now -> Next -> Then Visual Routine Modal
      if (!document.getElementById("routine-modal-backdrop")) {
        const routineEl = document.createElement("div");
        routineEl.id = "routine-modal-backdrop";
        routineEl.className = "modal-backdrop";
        routineEl.style.display = "none";
        routineEl.style.zIndex = "9500";
        routineEl.innerHTML = `
          <div class="modal-card" style="max-width:740px; width:95vw;">
            <div class="modal-header">
              <h3 class="modal-title" style="margin:0;">Now · Next · Then Visual Schedule</h3>
              <button class="modal-close-btn" id="btn-close-routine">&times;</button>
            </div>
            <div style="display:flex; flex-direction:column; gap:14px; padding-top:8px;">
              <p style="font-size:0.85rem; color:var(--gh-text-secondary); margin:0;">
                Tap a card to speak &amp; check it off, or pick a slot below to customize the routine.
              </p>
              <div class="routine-slots-grid" id="routine-slots-grid"></div>
              <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; padding-top:6px; border-top:1px solid var(--gh-border-muted);">
                <div style="font-size:0.8rem; font-weight:700; color:var(--gh-text-secondary);">
                  Change slot:
                  <button class="routine-preset-chip" data-edit-slot="0">1. NOW</button>
                  <button class="routine-preset-chip" data-edit-slot="1">2. NEXT</button>
                  <button class="routine-preset-chip" data-edit-slot="2">3. THEN</button>
                </div>
                <div style="display:flex; gap:8px;">
                  <button class="header-btn" id="btn-routine-speak-all">Speak Schedule</button>
                  <button class="header-btn" id="btn-routine-reset">Reset Checkmarks</button>
                </div>
              </div>
              <div class="routine-presets-row" id="routine-presets-row"></div>
            </div>
          </div>
        `;
        document.body.appendChild(routineEl);

        document.getElementById("btn-close-routine").addEventListener("click", () => {
          routineEl.style.display = "none";
        });
        routineEl.addEventListener("click", (e) => {
          if (e.target === routineEl) routineEl.style.display = "none";
        });
        document.getElementById("btn-routine-speak-all").addEventListener("click", () => {
          const msg = `First is ${this.routine[0].label}. Next is ${this.routine[1].label}. Then is ${this.routine[2].label}.`;
          if (window.aacAudio) window.aacAudio.speak(msg);
        });
        document.getElementById("btn-routine-reset").addEventListener("click", () => {
          this.routine.forEach((s) => { s.done = false; });
          this.saveRoutine();
          this.renderRoutineModal();
        });
        routineEl.querySelectorAll("[data-edit-slot]").forEach((btn) => {
          btn.addEventListener("click", () => {
            this.editingSlotIndex = parseInt(btn.getAttribute("data-edit-slot"), 10);
            this.renderRoutineModal();
          });
        });
      }
    }

    openYesNoPrompt(phraseText, speakPrompt = false) {
      const backdrop = document.getElementById("yesno-prompt-backdrop");
      const textEl = document.getElementById("yesno-phrase-text");
      if (!backdrop || !textEl) return;

      this.activePromptText = phraseText;
      textEl.textContent = phraseText;
      backdrop.classList.add("open");

      if (speakPrompt && window.aacAudio) {
        window.aacAudio.speak(phraseText);
      }
    }

    closeYesNoPrompt() {
      const backdrop = document.getElementById("yesno-prompt-backdrop");
      if (backdrop) backdrop.classList.remove("open");
    }

    handleYesNoAnswer(label, spokenText, icon, btnEl) {
      if (btnEl) {
        btnEl.classList.add("chosen-pulse");
        setTimeout(() => btnEl.classList.remove("chosen-pulse"), 450);
      }

      if (window.aacAudio) {
        window.aacAudio.hapticPulse(28);
        if (label === "YES") window.aacAudio.playCelebrationChime();
        else window.aacAudio.playTap();
        window.aacAudio.speak(spokenText);
      }

      if (window.aacApp) {
        window.aacApp.sentenceStrip.push({
          id: "yesno_" + Date.now(),
          label: label,
          speech: spokenText,
          icon: icon,
          category: "social"
        });
        window.aacApp.renderSentenceStrip();
        window.aacApp.sessionLog.push({
          timestamp: new Date().toISOString(),
          tileId: "prompt_" + label.toLowerCase(),
          label: `${label} (to: ${this.activePromptText})`,
          category: "social",
          speech: spokenText,
          boardId: window.aacApp.currentBoardId,
          touchMode: window.aacApp.touchMode,
          elapsedSec: Math.round((Date.now() - window.aacApp.sessionStartTime) / 1000)
        });
      }

      setTimeout(() => this.closeYesNoPrompt(), 550);
    }

    openRoutineModal() {
      const modal = document.getElementById("routine-modal-backdrop");
      if (!modal) return;
      modal.style.display = "flex";
      this.renderRoutineModal();
    }

    renderRoutineModal() {
      const grid = document.getElementById("routine-slots-grid");
      const presetsRow = document.getElementById("routine-presets-row");
      if (!grid || !presetsRow) return;

      const slotClasses = ["slot-now", "slot-next", "slot-then"];
      grid.innerHTML = "";
      this.routine.forEach((slot, idx) => {
        const card = document.createElement("button");
        card.className = `routine-slot-card ${slotClasses[idx]} ${slot.done ? "slot-done" : ""}`;
        card.style.outline = (idx === this.editingSlotIndex) ? "2px solid #facc15" : "none";
        card.innerHTML = `
          <span class="routine-step-badge">${slot.step} ${slot.done ? "✓ DONE" : ""}</span>
          <span class="routine-icon">${slot.icon}</span>
          <span class="routine-title">${slot.label}</span>
        `;
        card.addEventListener("click", () => {
          slot.done = !slot.done;
          this.saveRoutine();
          this.renderRoutineModal();
          if (window.aacAudio) {
            if (slot.done) {
              window.aacAudio.playCelebrationChime();
              const nextSlot = this.routine[idx + 1];
              const msg = nextSlot
                ? `${slot.label} is all done! Next is ${nextSlot.label}.`
                : `${slot.label} is all done! Great job!`;
              window.aacAudio.speak(msg);
            } else {
              window.aacAudio.speak(`${slot.step}: ${slot.label}`);
            }
          }
        });
        grid.appendChild(card);
      });

      presetsRow.innerHTML = "";
      ROUTINE_PRESETS.forEach((preset) => {
        const chip = document.createElement("button");
        chip.className = "routine-preset-chip";
        chip.textContent = `${preset.icon} ${preset.label}`;
        chip.addEventListener("click", () => {
          this.routine[this.editingSlotIndex].label = preset.label;
          this.routine[this.editingSlotIndex].icon = preset.icon;
          this.routine[this.editingSlotIndex].done = false;
          this.saveRoutine();
          this.renderRoutineModal();
          if (window.aacAudio) {
            window.aacAudio.playTap();
            window.aacAudio.speak(`${this.routine[this.editingSlotIndex].step} set to ${preset.label}`);
          }
        });
        presetsRow.appendChild(chip);
      });
    }

    /**
     * Render Smart Next-Word Predictions whenever the sentence strip updates
     */
    updatePredictions() {
      const ribbon = document.getElementById("prediction-ribbon");
      if (!ribbon || !window.aacApp || !window.smartFavorites) return;

      const strip = window.aacApp.sentenceStrip;
      if (!strip || strip.length === 0) {
        ribbon.classList.remove("visible");
        return;
      }

      const lastChip = strip[strip.length - 1];
      const lastWord = (lastChip.speech || lastChip.label || "").split(/\s+/).pop();
      const predictions = window.smartFavorites.getNextWordPredictions(lastWord);

      const fullText = strip.map((c) => c.speech).join(" ").trim();
      const showAskYesNoChip = this.shouldTriggerYesNo(fullText + "?");

      if (predictions.length === 0 && !showAskYesNoChip) {
        ribbon.classList.remove("visible");
        return;
      }

      ribbon.innerHTML = `<span class="prediction-label">Next Word:</span>`;

      predictions.forEach((tile) => {
        const btn = document.createElement("button");
        btn.className = "pred-chip";
        btn.innerHTML = `<span>${tile.icon || "✨"}</span><span>${tile.label}</span>`;
        btn.addEventListener("click", () => {
          window.aacApp.activateTile(tile);
        });
        ribbon.appendChild(btn);
      });

      if (showAskYesNoChip) {
        const ynChip = document.createElement("button");
        ynChip.className = "pred-chip pred-question-chip";
        ynChip.textContent = "Ask YES / NO?";
        ynChip.addEventListener("click", () => {
          const q = fullText.endsWith("?") ? fullText : fullText + "?";
          this.openYesNoPrompt(q, true);
        });
        ribbon.appendChild(ynChip);
      }

      ribbon.classList.add("visible");
    }

    /**
     * Hook cleanly into window.aacApp methods (speakSentence, renderSentenceStrip,
     * favorite phrase clicks, and Food Wheel winners)
     */
    hookIntoAacApp() {
      const attach = () => {
        const app = window.aacApp;
        if (!app || app._powerFeaturesHooked) return;
        app._powerFeaturesHooked = true;

        // 1. Wrap speakSentence -> auto-trigger YES/NO prompt for questions & "I want..." choices
        const origSpeakSentence = app.speakSentence.bind(app);
        app.speakSentence = () => {
          const fullText = app.sentenceStrip.map((c) => c.speech).join(" ").trim();
          origSpeakSentence();
          if (this.shouldTriggerYesNo(fullText)) {
            const displayQ = fullText.endsWith("?") ? fullText : `${fullText}?`;
            setTimeout(() => this.openYesNoPrompt(displayQ, false), 350);
          }
        };

        // 2. Wrap renderSentenceStrip -> update live next-word predictions
        const origRenderStrip = app.renderSentenceStrip.bind(app);
        app.renderSentenceStrip = () => {
          origRenderStrip();
          this.updatePredictions();
        };

        // 3. Wrap renderFavoritesRibbon -> clicking a favorite question/want phrase triggers YES/NO!
        const origRenderFavs = app.renderFavoritesRibbon.bind(app);
        app.renderFavoritesRibbon = () => {
          origRenderFavs();
          const favRibbon = document.getElementById("favorites-ribbon");
          if (!favRibbon) return;
          favRibbon.querySelectorAll(".phrase-chip").forEach((chip) => {
            chip.addEventListener("click", () => {
              const rawText = chip.textContent.replace(/^[^A-Za-z0-9"]+/, "").replace(/^"+|"+$/g, "").trim();
              if (this.shouldTriggerYesNo(rawText)) {
                const displayQ = rawText.endsWith("?") ? rawText : `${rawText}?`;
                setTimeout(() => this.openYesNoPrompt(displayQ, false), 400);
              }
            });
          });
        };
        // Re-run once so initial favorites chips get hooked
        app.renderFavoritesRibbon();
      };

      if (window.aacApp) {
        attach();
      } else {
        window.addEventListener("DOMContentLoaded", () => setTimeout(attach, 80));
        setTimeout(attach, 250);
      }
    }

    bindKeyboardShortcuts() {
      window.addEventListener("keydown", (e) => {
        const backdrop = document.getElementById("yesno-prompt-backdrop");
        if (!backdrop || !backdrop.classList.contains("open")) return;
        if (document.activeElement && document.activeElement.tagName === "INPUT") return;

        if (e.key === "y" || e.key === "Y" || e.key === "ArrowLeft") {
          document.getElementById("btn-mega-yes")?.click();
        } else if (e.key === "n" || e.key === "N" || e.key === "ArrowRight") {
          document.getElementById("btn-mega-no")?.click();
        } else if (e.key === "Escape") {
          this.closeYesNoPrompt();
        }
      });
    }
  }

  window.addEventListener("DOMContentLoaded", () => {
    window.aacPowerFeatures = new AacPowerFeatures();
  });
})();
