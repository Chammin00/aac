/**
 * Amina AAC Studio — Clinical White-Paper Suite
 * Implements evidence-based features from Proloquo2Go (AssistiveWare),
 * LAMP Words for Life (PRC-Saltillo), and TD Snap Core First (Tobii Dynavox):
 *
 * 1. Progressive Language / Vocabulary Builder Masking (Preserves fixed motor-plan positions!)
 *    - Stage 1 (Starter 6), Stage 2 (Early 12), Stage 3 (Growing 24), Stage 4 (Full Core)
 *    - Masked tiles stay in their exact grid slot (empty/dimmed placeholder) so muscle memory never shifts.
 * 2. TD Snap "QuickFires" Conversational Fast-Triggers
 *    - Instant social/conversational phrases ("Wait a minute", "I'm thinking", "My turn!", etc.)
 *      that speak immediately WITHOUT clearing the user's active sentence strip.
 * 3. On-Screen Phonetic Keyboard (SNUG Literacy Bridge)
 *    - Full QWERTY / ABC toggle, phonetic letter-sound feedback, live word predictions,
 *      instant Speak or Add-to-Sentence-Strip, and automatic YES/NO trigger on "?" questions.
 * 4. Motor-Plan Word Finder (Aided Language Stimulation / Partner Modeling)
 *    - Search any word across all boards and highlight/spotlight the exact folder + button path!
 */

(function () {
  "use strict";

  const MASK_STAGE_KEY = "AMINA_PROGRESSIVE_MASK_STAGE";

  // Developmental Core Vocabulary Stages (based on Banajee / AssistiveWare Crescendo / LAMP)
  const PROGRESSIVE_STAGES = {
    full: {
      id: "full",
      label: "Stage 4: Full Vocabulary",
      desc: "All core & fringe buttons visible",
      allowIds: null // null = show all
    },
    stage1: {
      id: "stage1",
      label: "Stage 1: First 6 Core",
      desc: "High-power starter words (I, Want, More, Help, Yes, No) in fixed motor-plan spots",
      allowLabels: ["i / me", "i", "want", "more", "help", "yes", "no", "stop", "eat", "water", "whataburger"]
    },
    stage2: {
      id: "stage2",
      label: "Stage 2: Early 14 Core",
      desc: "Adds Go, Play, Like, All Done, Eat, Drink, Please, Feelings",
      allowLabels: [
        "i / me", "i", "want", "more", "help", "yes", "no", "stop", "go", "play",
        "like", "eat", "drink", "please", "thank you", "all done", "feelings",
        "water", "snack", "whataburger", "pizza"
      ]
    },
    stage3: {
      id: "stage3",
      label: "Stage 3: Growing 24 Core",
      desc: "Adds You, See, Make, Open, Look, Good, Bad, Big, Little, Where, What",
      allowLabels: [
        "i / me", "i", "you", "want", "more", "help", "yes", "no", "stop", "go", "play",
        "like", "eat", "drink", "please", "thank you", "all done", "feelings",
        "see", "look", "open", "make", "good", "bad", "big", "little", "where", "what",
        "water", "juice", "snack", "whataburger", "pizza", "apple", "cookie"
      ]
    }
  };

  // TD Snap Core First "QuickFires" — Formulaic fast-paced social phrases
  const QUICKFIRES_GROUPS = [
    {
      title: "Conversation Repair & Turn-Taking",
      color: "#58a6ff",
      phrases: [
        { label: "Wait a minute", speech: "Wait a minute please, I am building my sentence." },
        { label: "I have something to say", speech: "Excuse me, I have something to say." },
        { label: "Say that again", speech: "Can you please say that again?" },
        { label: "Not that one", speech: "No, not that one." },
        { label: "My turn!", speech: "It is my turn!" },
        { label: "Your turn", speech: "Now it is your turn." }
      ]
    },
    {
      title: "Social Reactions & Feelings",
      color: "#3fb950",
      phrases: [
        { label: "Look at that!", speech: "Hey, look at that!" },
        { label: "That's funny!", speech: "Haha, that is really funny!" },
        { label: "I love it!", speech: "I love it!" },
        { label: "I don't like it", speech: "I do not like that." },
        { label: "I'm thinking...", speech: "Hold on, I am thinking." },
        { label: "Great job!", speech: "Great job!" }
      ]
    },
    {
      title: "Greetings & Polite Closers",
      color: "#bc8cff",
      phrases: [
        { label: "Hi! How are you?", speech: "Hi! How are you doing?" },
        { label: "I am good!", speech: "I am doing good, thank you!" },
        { label: "Thank you so much", speech: "Thank you so much!" },
        { label: "See you later!", speech: "Goodbye! See you later!" }
      ]
    }
  ];

  const QWERTY_ROWS = [
    ["Q", "W", "E", "R", "T", "Y", "U", "I", "O", "P"],
    ["A", "S", "D", "F", "G", "H", "J", "K", "L"],
    ["Z", "X", "C", "V", "B", "N", "M", "?"]
  ];

  const KEYBOARD_COMMON_WORDS = [
    "Whataburger", "water", "want", "please", "thank you", "help", "more", "play",
    "Cowboys", "pizza", "hungry", "bathroom", "outside", "music", "happy", "tired",
    "mom", "dad", "friend", "yes", "no", "stop", "break", "hello", "goodbye"
  ];

  class AacClinicalSuite {
    constructor() {
      this.maskStage = localStorage.getItem(MASK_STAGE_KEY) || "full";
      this.phoneticKeyFeedback = true;
      this.typedText = "";

      this.injectToolbarButtons();
      this.injectModals();
      this.hookBoardRendering();
    }

    injectToolbarButtons() {
      const dock = document.getElementById("emergency-quick-dock");
      if (!dock) return;
      const rightGroup = dock.querySelectorAll(".quick-dock-group")[1] || dock;

      if (!document.getElementById("btn-open-quickfires")) {
        const qfBtn = document.createElement("button");
        qfBtn.id = "btn-open-quickfires";
        qfBtn.className = "emerg-btn emerg-clinical-qf";
        qfBtn.title = "TD Snap QuickFires: Instant conversational phrases without clearing your sentence";
        qfBtn.innerHTML = `
          <svg class="ui-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>
          <span>QUICKFIRES</span>
        `;
        qfBtn.addEventListener("click", () => this.openQuickFiresModal());
        rightGroup.appendChild(qfBtn);
      }

      if (!document.getElementById("btn-open-keyboard")) {
        const kbBtn = document.createElement("button");
        kbBtn.id = "btn-open-keyboard";
        kbBtn.className = "emerg-btn emerg-clinical-kb";
        kbBtn.title = "Phonetic Keyboard for independent spelling & novel sentences (SNUG)";
        kbBtn.innerHTML = `
          <svg class="ui-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="4" width="20" height="16" rx="2"/><path d="M6 8h.01M10 8h.01M14 8h.01M18 8h.01M8 12h.01M12 12h.01M16 12h.01M7 16h10"/></svg>
          <span>KEYBOARD</span>
        `;
        kbBtn.addEventListener("click", () => this.openKeyboardModal());
        rightGroup.appendChild(kbBtn);
      }

      if (!document.getElementById("btn-open-clinical-tools")) {
        const maskBtn = document.createElement("button");
        maskBtn.id = "btn-open-clinical-tools";
        maskBtn.className = "emerg-btn emerg-clinical-mask";
        maskBtn.title = "Progressive Vocabulary Masking (Motor Planning) & Word Finder";
        maskBtn.innerHTML = `
          <svg class="ui-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2L2 7l10 5 10-5-10-5z"/><path d="M2 17l10 5 10-5"/><path d="M2 12l10 5 10-5"/></svg>
          <span id="mask-stage-btn-label">${this.maskStage === "full" ? "STAGE / FIND" : this.maskStage.toUpperCase()}</span>
        `;
        maskBtn.addEventListener("click", () => this.openClinicalModal());
        rightGroup.appendChild(maskBtn);
      }
    }

    injectModals() {
      // 1. QuickFires Modal
      if (!document.getElementById("quickfires-modal")) {
        const qfModal = document.createElement("div");
        qfModal.id = "quickfires-modal";
        qfModal.className = "modal-backdrop";
        qfModal.style.display = "none";
        qfModal.style.zIndex = "9550";
        qfModal.innerHTML = `
          <div class="modal-card" style="max-width:780px; width:95vw; max-height:88vh; overflow-y:auto;">
            <div class="modal-header">
              <div>
                <h3 class="modal-title" style="margin:0;">QuickFires · Instant Social Phrases</h3>
                <p style="margin:2px 0 0; font-size:0.78rem; color:var(--gh-text-secondary);">Speaks immediately without clearing the sentence you are building (TD Snap Core First method)</p>
              </div>
              <button class="modal-close-btn" id="btn-close-quickfires">&times;</button>
            </div>
            <div id="quickfires-body" style="display:flex; flex-direction:column; gap:14px; padding-top:10px;"></div>
          </div>
        `;
        document.body.appendChild(qfModal);

        const body = document.getElementById("quickfires-body");
        QUICKFIRES_GROUPS.forEach((grp) => {
          const sec = document.createElement("div");
          sec.innerHTML = `<div style="font-size:0.76rem; font-weight:800; text-transform:uppercase; letter-spacing:0.05em; color:${grp.color}; margin-bottom:8px;">${grp.title}</div>`;
          const grid = document.createElement("div");
          grid.className = "quickfires-grid";
          grp.phrases.forEach((p) => {
            const b = document.createElement("button");
            b.className = "quickfire-btn";
            b.style.borderColor = grp.color;
            b.textContent = p.label;
            b.addEventListener("click", () => {
              if (window.aacAudio) {
                window.aacAudio.hapticPulse(18);
                window.aacAudio.playSpeechPromptChime();
                window.aacAudio.speak(p.speech);
              }
              b.classList.add("qf-fired");
              setTimeout(() => b.classList.remove("qf-fired"), 350);
            });
            grid.appendChild(b);
          });
          sec.appendChild(grid);
          body.appendChild(sec);
        });

        document.getElementById("btn-close-quickfires").addEventListener("click", () => {
          qfModal.style.display = "none";
        });
        qfModal.addEventListener("click", (e) => {
          if (e.target === qfModal) qfModal.style.display = "none";
        });
      }

      // 2. Phonetic Keyboard Modal (SNUG Literacy Bridge)
      if (!document.getElementById("phonetic-keyboard-modal")) {
        const kbModal = document.createElement("div");
        kbModal.id = "phonetic-keyboard-modal";
        kbModal.className = "modal-backdrop";
        kbModal.style.display = "none";
        kbModal.style.zIndex = "9560";
        kbModal.innerHTML = `
          <div class="modal-card" style="max-width:860px; width:96vw;">
            <div class="modal-header">
              <div>
                <h3 class="modal-title" style="margin:0;">Phonetic Keyboard · Type to Speak (SNUG)</h3>
                <p style="margin:2px 0 0; font-size:0.78rem; color:var(--gh-text-secondary);">Spell any word with live predictions and optional phonics letter sounds</p>
              </div>
              <div style="display:flex; align-items:center; gap:10px;">
                <label style="font-size:0.78rem; color:var(--gh-text-secondary); display:inline-flex; align-items:center; gap:5px; cursor:pointer;">
                  <input type="checkbox" id="chk-kb-phonics" checked style="width:16px;height:16px;"> Letter Sounds
                </label>
                <button class="modal-close-btn" id="btn-close-keyboard">&times;</button>
              </div>
            </div>
            <div style="display:flex; flex-direction:column; gap:10px; padding-top:10px;">
              <div class="kb-display-row">
                <input type="text" id="kb-text-input" class="kb-text-input" placeholder="Type or tap letters below..." aria-label="Typed message">
                <button class="header-btn accent-btn" id="btn-kb-speak" style="min-height:46px; padding:0 18px; font-weight:800;">SPEAK</button>
                <button class="header-btn" id="btn-kb-to-strip" style="min-height:46px; padding:0 14px;">+ Strip</button>
              </div>
              <div class="kb-pred-row" id="kb-pred-row"></div>
              <div class="kb-keys-wrap" id="kb-keys-wrap"></div>
            </div>
          </div>
        `;
        document.body.appendChild(kbModal);

        this.renderKeyboardKeys();

        document.getElementById("chk-kb-phonics").addEventListener("change", (e) => {
          this.phoneticKeyFeedback = e.target.checked;
        });
        document.getElementById("btn-close-keyboard").addEventListener("click", () => {
          kbModal.style.display = "none";
        });
        kbModal.addEventListener("click", (e) => {
          if (e.target === kbModal) kbModal.style.display = "none";
        });

        const input = document.getElementById("kb-text-input");
        input.addEventListener("input", () => {
          this.typedText = input.value;
          this.updateKeyboardPredictions();
        });

        document.getElementById("btn-kb-speak").addEventListener("click", () => {
          const text = (input.value || "").trim();
          if (!text) return;
          if (window.aacAudio) {
            window.aacAudio.playSpeechPromptChime();
            window.aacAudio.speak(text);
          }
          if (window.aacPowerFeatures && window.aacPowerFeatures.shouldTriggerYesNo(text)) {
            kbModal.style.display = "none";
            const q = text.endsWith("?") ? text : text + "?";
            setTimeout(() => window.aacPowerFeatures.openYesNoPrompt(q, false), 350);
          }
        });

        document.getElementById("btn-kb-to-strip").addEventListener("click", () => {
          const text = (input.value || "").trim();
          if (!text || !window.aacApp) return;
          window.aacApp.sentenceStrip.push({
            id: "typed_" + Date.now(),
            label: text.toUpperCase(),
            speech: text,
            icon: "⌨️",
            category: "misc"
          });
          window.aacApp.renderSentenceStrip();
          input.value = "";
          this.typedText = "";
          this.updateKeyboardPredictions();
          kbModal.style.display = "none";
        });
      }

      // 3. Clinical Tools Modal (Progressive Language Masking + Motor-Plan Word Finder)
      if (!document.getElementById("clinical-tools-modal")) {
        const clinModal = document.createElement("div");
        clinModal.id = "clinical-tools-modal";
        clinModal.className = "modal-backdrop";
        clinModal.style.display = "none";
        clinModal.style.zIndex = "9570";
        clinModal.innerHTML = `
          <div class="modal-card" style="max-width:740px; width:95vw; max-height:88vh; overflow-y:auto;">
            <div class="modal-header">
              <div>
                <h3 class="modal-title" style="margin:0;">Clinical Motor Planning &amp; Word Finder</h3>
                <p style="margin:2px 0 0; font-size:0.78rem; color:var(--gh-text-secondary);">Proloquo2Go Progressive Masking + LAMP Fixed Motor-Plan Spotlight</p>
              </div>
              <button class="modal-close-btn" id="btn-close-clinical">&times;</button>
            </div>
            <div style="display:flex; flex-direction:column; gap:16px; padding-top:10px;">
              <div>
                <div style="font-size:0.8rem; font-weight:800; color:var(--gh-accent-blue); text-transform:uppercase; margin-bottom:8px;">
                  1. Progressive Language Masking (Buttons Never Move!)
                </div>
                <div class="mask-stages-grid" id="mask-stages-grid"></div>
              </div>
              <div style="border-top:1px solid var(--gh-border-muted); padding-top:14px;">
                <div style="font-size:0.8rem; font-weight:800; color:var(--gh-accent-green); text-transform:uppercase; margin-bottom:8px;">
                  2. Motor-Plan Word Finder (Aided Language Modeling)
                </div>
                <div style="display:flex; gap:8px;">
                  <input type="text" id="word-finder-input" class="partner-ask-input" placeholder="Search any word (e.g. Whataburger, Water, Happy, Play)...">
                  <button class="header-btn accent-btn" id="btn-word-finder-go" style="padding:8px 16px;">Spotlight</button>
                </div>
                <div id="word-finder-results" style="display:flex; flex-wrap:wrap; gap:8px; margin-top:10px;"></div>
              </div>
            </div>
          </div>
        `;
        document.body.appendChild(clinModal);

        document.getElementById("btn-close-clinical").addEventListener("click", () => {
          clinModal.style.display = "none";
        });
        clinModal.addEventListener("click", (e) => {
          if (e.target === clinModal) clinModal.style.display = "none";
        });

        const wfInput = document.getElementById("word-finder-input");
        const runSearch = () => this.renderWordFinderResults(wfInput.value);
        wfInput.addEventListener("input", runSearch);
        document.getElementById("btn-word-finder-go").addEventListener("click", runSearch);
      }
    }

    openQuickFiresModal() {
      const m = document.getElementById("quickfires-modal");
      if (m) m.style.display = "flex";
    }

    openKeyboardModal() {
      const m = document.getElementById("phonetic-keyboard-modal");
      if (m) {
        m.style.display = "flex";
        this.updateKeyboardPredictions();
        setTimeout(() => document.getElementById("kb-text-input")?.focus(), 80);
      }
    }

    openClinicalModal() {
      const m = document.getElementById("clinical-tools-modal");
      if (!m) return;
      m.style.display = "flex";
      this.renderMaskStages();
      this.renderWordFinderResults("");
    }

    renderKeyboardKeys() {
      const wrap = document.getElementById("kb-keys-wrap");
      if (!wrap) return;
      wrap.innerHTML = "";

      const input = document.getElementById("kb-text-input");
      QWERTY_ROWS.forEach((row) => {
        const rowEl = document.createElement("div");
        rowEl.className = "kb-row";
        row.forEach((ch) => {
          const k = document.createElement("button");
          k.className = "kb-key";
          k.textContent = ch;
          k.addEventListener("click", () => {
            input.value += ch.toLowerCase();
            this.typedText = input.value;
            this.updateKeyboardPredictions();
            if (window.aacAudio) {
              window.aacAudio.hapticPulse(10);
              if (this.phoneticKeyFeedback && /^[a-z]$/i.test(ch)) {
                window.aacAudio.speak(ch.toLowerCase(), 1.08, 1.15);
              } else {
                window.aacAudio.playTap();
              }
            }
          });
          rowEl.appendChild(k);
        });
        wrap.appendChild(rowEl);
      });

      // Space, Backspace, Clear row
      const bottomRow = document.createElement("div");
      bottomRow.className = "kb-row";
      bottomRow.innerHTML = `
        <button class="kb-key kb-wide" id="kb-key-clear">CLEAR</button>
        <button class="kb-key kb-space" id="kb-key-space">SPACE</button>
        <button class="kb-key kb-wide" id="kb-key-back">BACKSPACE</button>
      `;
      wrap.appendChild(bottomRow);

      document.getElementById("kb-key-clear").addEventListener("click", () => {
        input.value = "";
        this.typedText = "";
        this.updateKeyboardPredictions();
      });
      document.getElementById("kb-key-space").addEventListener("click", () => {
        input.value += " ";
        this.typedText = input.value;
        this.updateKeyboardPredictions();
      });
      document.getElementById("kb-key-back").addEventListener("click", () => {
        input.value = input.value.slice(0, -1);
        this.typedText = input.value;
        this.updateKeyboardPredictions();
      });
    }

    updateKeyboardPredictions() {
      const row = document.getElementById("kb-pred-row");
      const input = document.getElementById("kb-text-input");
      if (!row || !input) return;

      const val = input.value || "";
      const parts = val.split(/\s+/);
      const currentFragment = (parts[parts.length - 1] || "").toLowerCase();

      const matches = KEYBOARD_COMMON_WORDS.filter((w) =>
        currentFragment ? w.toLowerCase().startsWith(currentFragment) : true
      ).slice(0, 7);

      row.innerHTML = "";
      matches.forEach((word) => {
        const chip = document.createElement("button");
        chip.className = "pred-chip";
        chip.textContent = word;
        chip.addEventListener("click", () => {
          parts[parts.length - 1] = word;
          input.value = parts.join(" ") + " ";
          this.typedText = input.value;
          if (window.aacAudio) window.aacAudio.speak(word);
          this.updateKeyboardPredictions();
        });
        row.appendChild(chip);
      });
    }

    renderMaskStages() {
      const grid = document.getElementById("mask-stages-grid");
      if (!grid) return;
      grid.innerHTML = "";

      Object.values(PROGRESSIVE_STAGES).forEach((st) => {
        const card = document.createElement("button");
        card.className = `mask-stage-card ${this.maskStage === st.id ? "active" : ""}`;
        card.innerHTML = `
          <strong>${st.label}</strong>
          <span>${st.desc}</span>
        `;
        card.addEventListener("click", () => {
          this.maskStage = st.id;
          localStorage.setItem(MASK_STAGE_KEY, st.id);
          const lbl = document.getElementById("mask-stage-btn-label");
          if (lbl) lbl.textContent = st.id === "full" ? "STAGE / FIND" : st.id.toUpperCase();
          this.renderMaskStages();
          this.applyProgressiveMaskToGrid();
          if (window.aacAudio) {
            window.aacAudio.playTap();
            window.aacAudio.speak(`${st.label} active.`);
          }
        });
        grid.appendChild(card);
      });
    }

    applyProgressiveMaskToGrid() {
      const grid = document.getElementById("aac-grid");
      if (!grid) return;
      const stage = PROGRESSIVE_STAGES[this.maskStage] || PROGRESSIVE_STAGES.full;
      const tiles = grid.querySelectorAll(".aac-tile");

      tiles.forEach((el) => {
        if (!stage.allowLabels) {
          el.classList.remove("tile-masked");
          el.removeAttribute("aria-hidden");
          return;
        }
        const label = (el.querySelector(".tile-label")?.textContent || "").toLowerCase().trim();
        const isAllowed = stage.allowLabels.some((w) => label === w || label.startsWith(w + " "));
        if (isAllowed) {
          el.classList.remove("tile-masked");
          el.removeAttribute("aria-hidden");
        } else {
          el.classList.add("tile-masked");
          el.setAttribute("aria-hidden", "true");
        }
      });
    }

    renderWordFinderResults(query) {
      const resEl = document.getElementById("word-finder-results");
      const boardsMap = window.aacData?.boards || window.AAC_BOARDS;
      if (!resEl || !boardsMap) return;

      const q = (query || "").toLowerCase().trim();
      const matches = [];
      Object.values(boardsMap).forEach((board) => {
        if (!board || !Array.isArray(board.tiles)) return;
        board.tiles.forEach((tile) => {
          const hay = `${tile.label || ""} ${tile.speech || ""}`.toLowerCase();
          if (!q || hay.includes(q)) {
            matches.push({ board, tile });
          }
        });
      });

      resEl.innerHTML = "";
      matches.slice(0, 12).forEach(({ board, tile }) => {
        const chip = document.createElement("button");
        chip.className = "pred-chip";
        chip.innerHTML = `<span>${tile.icon || "💬"}</span><span><strong>${tile.label}</strong> <small style="opacity:0.75;">(${board.name})</small></span>`;
        chip.addEventListener("click", () => {
          this.spotlightWordMotorPath(board.id, tile.id, tile.label);
        });
        resEl.appendChild(chip);
      });
    }

    spotlightWordMotorPath(boardId, tileId, label) {
      const modal = document.getElementById("clinical-tools-modal");
      if (modal) modal.style.display = "none";
      if (!window.aacApp) return;

      window.aacApp.switchMainTab("aac");
      window.aacApp.navigateToBoard(boardId);

      setTimeout(() => {
        const grid = document.getElementById("aac-grid");
        if (!grid) return;
        const tiles = Array.from(grid.querySelectorAll(".aac-tile"));
        const target = tiles.find((el) => {
          const lbl = (el.querySelector(".tile-label")?.textContent || "").toLowerCase().trim();
          return lbl === label.toLowerCase().trim();
        });
        if (target) {
          target.classList.remove("tile-masked");
          target.classList.add("tile-motor-spotlight");
          target.scrollIntoView({ behavior: "smooth", block: "center" });
          if (window.aacAudio) {
            window.aacAudio.playSpeechPromptChime();
            window.aacAudio.speak(`Here is ${label}`);
          }
          setTimeout(() => target.classList.remove("tile-motor-spotlight"), 3200);
        }
      }, 220);
    }

    hookBoardRendering() {
      const attach = () => {
        const app = window.aacApp;
        if (!app || app._clinicalSuiteHooked) return;
        app._clinicalSuiteHooked = true;

        const origRenderBoard = app.renderCurrentBoard.bind(app);
        app.renderCurrentBoard = () => {
          origRenderBoard();
          this.applyProgressiveMaskToGrid();
        };
        this.applyProgressiveMaskToGrid();
      };

      if (window.aacApp) {
        attach();
      } else {
        window.addEventListener("DOMContentLoaded", () => setTimeout(attach, 120));
        setTimeout(attach, 320);
      }
    }
  }

  window.addEventListener("DOMContentLoaded", () => {
    setTimeout(() => {
      window.aacClinicalSuite = new AacClinicalSuite();
    }, 60);
  });
})();
