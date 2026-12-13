# Clinical AAC White Paper Benchmark & Implementation Map

This reference synthesizes published clinical white papers and evidence-based practice frameworks from the three highest-rated AAC platforms worldwide and documents how **Amina AAC Studio** implements each clinical pillar.

## 1. Top-Rated AAC Platforms & White Paper Foundations

| Platform | Publisher | Primary Clinical Framework | Key White-Paper Strengths |
| :--- | :--- | :--- | :--- |
| **Proloquo2Go** | AssistiveWare | Crescendo Developmental Core + Progressive Language | Presuming competence on a large grid, Progressive Language masking (unhiding words without shifting motor positions), grammatical inflections (`+S`, `+ING`, `+ED`), regional voices |
| **LAMP Words for Life** | PRC-Saltillo | Language Acquisition through Motor Planning (Unity / Minspeak) | Strict 1-to-1 invariant motor plans for procedural muscle memory, Vocabulary Builder masking, immediate auditory-motor feedback for ASD & apraxia |
| **TD Snap (Core First)** | Tobii Dynavox | Core First (Engagement, Literacy, Growth) | Formulaic **QuickFires** social phrases, Topic pages, On-screen phonetic keyboard for SNUG (Spontaneous Novel Utterance Generation), visual schedules/behavior supports, cross-platform + switch/eye-gaze access |

## 2. How Amina AAC Studio Applies Every Clinical Pillar

1. **80/20 Core Vocabulary + Modified Fitzgerald Key** (`js/aac-data.js`, `css/aac-theme.css`):
   - Color-coded parts of speech (People = Yellow, Verbs = Green, Nouns = Orange, Adjectives = Blue, Social = Pink, Questions = Purple) anchored on a fixed Universal Core 36 layout.
2. **Progressive Language / Vocabulary Builder Masking** (`js/aac-clinical-suite.js`):
   - Supports **Stage 1 (First 6 Core)**, **Stage 2 (Early 14 Core)**, **Stage 3 (Growing 24 Core)**, and **Stage 4 (Full Vocabulary)**.
   - Masked buttons remain in their exact grid slot as dimmed placeholders so **LAMP motor planning is never disrupted**.
3. **TD Snap QuickFires** (`js/aac-clinical-suite.js`):
   - Instant conversational phrases (*"Wait a minute"*, *"I have something to say"*, *"My turn!"*, *"That's funny!"*) that speak immediately without clearing the sentence currently being composed.
4. **SNUG Phonetic Keyboard + Hooked-on-Phonics Literacy Suite** (`js/aac-clinical-suite.js`, `js/phonics-data.js`):
   - Full QWERTY keyboard with phonetic letter-sound feedback, live word prediction, and 1-tap Speak or Add-to-Strip so there are "no dead ends" as learners progress to spelling.
5. **Aided Language Stimulation / Motor-Plan Word Finder** (`js/aac-clinical-suite.js`):
   - Searches across all boards and navigates directly to the target word while pulsing a high-visibility spotlight ring around the exact button location to teach the motor path.
6. **Instant YES / NO Quick Response & Emergency Regulation** (`js/aac-power-features.js`):
   - Zero-scroll giant YES/NO overlay auto-triggered on questions and choice requests (e.g., *"I want Whataburger?"*), paired with a persistent bottom emergency/sensory bar (`HELP`, `HURTS`, `BATHROOM`, `TOO LOUD`, `STOP / BREAK`) and a **Now · Next · Then** visual routine scheduler.
7. **Cross-Platform Offline Delivery (Web PWA + Signed Android APK)** (`sw.js`, `android/build-apk.ps1`):
   - Runs on iOS, Android (native APK with offline Android `TextToSpeech` + `Vibrator` bridge), Windows, and tablets with zero vendor lock-in.
