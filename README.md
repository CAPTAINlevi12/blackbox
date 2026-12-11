# BLACKBOX

**Don’t just learn it. Experience it. Break it. Build it. Understand it.**

BLACKBOX is an experiential learning workspace. The first playable lesson follows a brushed DC motor through five activities. A shared notebook records the learner’s inputs, measurements and feedback. A successful Lab trial supplies the reference voltage in What If?, so changing a circuit in one activity changes what the learner compares in the next.

| Activity | Try it in this build |
| --- | --- |
| **Explore** | Orbit the 3D cutaway, separate the motor parts, pick a component and turn the rotor. Optionally capture or upload a still image for Gemini to describe. |
| **Lab** | Tap a 3D jumper to unplug or reconnect it; tap the LED to reverse it. Change voltage or resistance and watch the current markers, LED and meter. Aim for 5–15 mA. |
| **Construct** | Drag parts from the front tray onto the numbered 3D stations, or tap a part and then a station. Rotate the armature and test the fit. A passing test shows the assembled motor turning. |
| **What If?** | Adjust the motor voltage or resistor on the 3D bench. The server model drives the preview; submit a prediction to record the trial and curve. Shaft motion on the motor bench is slowed by a factor of 60 so it can be inspected. |
| **Investigate** | Probe the live supply and current, isolate power, then probe each lead. Cite measurements from the fixed case to explain why the motor stopped. |

Open **Optimus**, the miniature 3D robot in the bottom-right corner of any workbench page. It waves hello, looks toward your question as you type, and nods when it answers. Ask “Where is Explore?” for directions and a link, “What can I do here?” for the lesson map, or “How does a DC motor turn?” for a short explanation. Optimus answers in the browser without an API key.

The Three.js workbenches use WebGL 2. Drag the background to orbit, scroll or pinch to zoom, or use the reset and full-screen buttons. With the viewport focused, arrow keys orbit and `+` / `−` zoom. Equivalent lesson controls are available outside the canvas, including tap-to-place assembly and diagnostic probes. Previews do not write notebook entries.

## Run locally

Requires Python 3.11–3.14, [uv](https://docs.astral.sh/uv/), and Node.js 22.12+ with npm. From the repository root:

```sh
uv sync --frozen
npm --prefix web ci
npm --prefix web run build
uv run uvicorn api.main:app --host 127.0.0.1 --port 8174
```

Open **http://127.0.0.1:8174**. FastAPI serves both the compiled app and the API on the same origin. **No API key, database server or sign-up is needed.** The interactive API reference is at `/docs`.

For frontend development, run the API command above with `--reload`, then run `npm --prefix web run dev` in a second terminal. Open the URL Vite prints. Its `/api` proxy points to port 8174.

## Storage and optional Gemini integration

- **Progress:** By default the server creates `data/blackbox.sqlite3`. An HTTP-only cookie identifies a per-browser learner profile. Returning with the same cookie restores the notebook; clearing it starts a new profile. This first version does not provide cross-device accounts. Retrying a submission with the same request ID does not add a duplicate trial.
- **PostgreSQL:** To use an existing empty database, run `uv sync --frozen --extra postgres`, set `DATABASE_URL=postgresql+psycopg://user:password@localhost:5432/blackbox` and run the server with the same extra (`uv run --extra postgres uvicorn api.main:app --port 8174`). The app creates its tables on startup. Switching databases selects a separate notebook store.
- **Gemini:** Set `GEMINI_API_KEY` on the **server**. `GEMINI_MODEL` defaults to `gemini-flash-latest` and can be changed to a Gemini model supporting text and images. For local settings, copy `.env.example` to `.env` and run `uv run --env-file .env uvicorn api.main:app --port 8174` (include `--extra postgres` if applicable). Never prefix the key with `VITE_`.
- **Images:** Opening the camera requests local permission. Capturing a still or choosing a file only previews it; **Analyse this image** explicitly sends that still to Gemini. The API validates images, bounds upload size and dimensions, re-encodes them and does not save image data in the notebook. Closing the camera or leaving Explore stops the camera tracks. Camera access needs localhost or HTTPS.
- **Hints:** Each module has a local field-guide hint. When configured, Gemini can offer a contextual hint using the module and last trial outcome. Without a key or if Gemini is unavailable, the guide uses the local hint. AI responses never calculate readings, grade attempts or award completion.

## Workbench feedback

Use **Feedback** from the overview or any activity to rate the experience, suggest an idea or report a problem. The report includes the page where the form was opened. The form asks for no name or email, and it does not include notebook trials.

To review submissions, run this on the server from the repository root:

```sh
uv run --frozen python -m api.feedback
```

The command prints one JSON object per report, with the receipt ID, date, page, category, rating and comment. Use the same `DATABASE_URL` as the app if you run it with PostgreSQL (and include `--extra postgres`).

## Models and exercise scope

- **LED bench:** Ideal wires and supply, one series resistor, a fixed 2 V forward LED drop, no reverse current. An open wire gives zero current. At 5 V and 330 Ω the closed forward circuit reads about **9.09 mA**.
- **Motor prediction:** A steady-state permanent-magnet model with fixed load current `0.5 A`, winding resistance `2 Ω`, and back-EMF constant `0.02 V·s/rad`. Speed is `max(0, V − I·R) / kₑ` in rad/s, converted to rpm. This starter model omits transients, heating and friction. The reference is the learner’s saved successful Lab voltage, or 6 V without a saved Lab trial.
- **Resistor prediction:** At 12 V, a change from 20 Ω to 40 Ω reduces current from 600 mA to 300 mA. The graph is computed from Ohm’s law.
- **Investigation:** The case uses predefined readings and a deterministic evidence rubric. The assembly is a three-part, three-station exercise. This build covers one lesson; additional domains, general-purpose simulations and classroom management are future work.

## Verify and navigate the code

```sh
uv run --frozen pytest -q
npm --prefix web run build
```

`api/lesson.py` holds the models, evidence and grading. `api/storage.py` stores learners and trials. `api/guide.py` handles the optional Gemini call, while `api/main.py` exposes the endpoints. The Three.js / React Three Fiber scenes live in `web/src/simulation/`; their component state also drives the keyboard controls and notebook submissions. The tests cover model boundaries, preview readings, the linked path, browser isolation, concurrent retries and image handling.
