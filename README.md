# BLACKBOX

**Don’t just learn it. Experience it. Break it. Build it. Understand it.**

BLACKBOX is an experiential learning workspace with six selectable 3D objects: a DC motor, filament bulb, solar panel, pendulum, gear train and hydraulic lift. The motor has a five-activity learning path; the other objects have standalone experiments. All six share the learner notebook.

The [learning studio](http://localhost:8174/) opens with a topic chooser, a full-width animated preview and a searchable catalogue. Scroll to reveal the experiments, or swipe, drag, or use the slider to browse the five motor activities. Motion can be paused and respects the device’s reduced-motion preference. Returning learners can reopen their last saved activity or continue the motor path at its first unfinished step.

### Model benches

| Bench | Try this experiment |
| --- | --- |
| [Electric bulb](http://localhost:8174/#bulb) | At **6 V**, inspect the first and last samples of the five-second cold start. The current falls from **7.17 A to 0.50 A** as resistance rises. Switch off from hot to see light and temperature decay after current reaches zero. Lift the glass, inspect the coil, slow or scrub the recording and save a specific sample. |
| [Solar panel](http://localhost:8174/#solar) | Aim the module at a **1,000 W/m²** direct beam with **25 °C** cells: it produces **100 W DC** in this model. Pin that measurement, set the uniform shade filter to **50%**, then raise the cells to **50 °C**: the model gives **45 W**. Drag the orange tilt handle, inspect the angular power curve and save the setup. |

### Mechanics benches

| Bench | Try this experiment |
| --- | --- |
| [Pendulum](http://localhost:8174/#pendulum) | Drag the brass bob aside and release it. At the same release angle and gravity, changing length from 0.50 m to 2.00 m doubles the period. Doubling mass changes energy but not period. |
| [Gear train](http://localhost:8174/#gears) | Drive a 36-tooth gear with a 12-tooth gear at 90 rpm. The output reads −30 rpm; adding an idler changes it to +30 rpm. Pause and step a single tooth to follow the mesh. |
| [Hydraulic lift](http://localhost:8174/#hydraulics) | At 2 cm² pump area, 20 cm² ram area and 50 N effort, one 50 mm stroke lifts a 40 kg load by 5 mm. Reduce effort and try another stroke. Open the release valve to lower the platform. |

### Motor activities

| Activity | Try it in this build |
| --- | --- |
| **Explore** | Orbit the 3D cutaway, separate the motor parts, pick a component and turn the rotor. Optionally capture or upload a still image for Gemini to describe. |
| **Lab** | Wire the series circuit and aim for 5–15 mA. Switch to the voltmeter, place the red and black probes on any of six terminals, and swap them to check polarity. An electrically floating pair gives no defined voltage. |
| **Construct** | Drag or tap to place the three motor parts. Align the shaft and test the fit, then run the assembled motor on the same dynamometer as What If?, starting at your saved Lab voltage. |
| **What If?** | Vary supply voltage and opposing shaft torque. Watch acceleration, stall current or open-circuit coasting on the meters and eight-second strip recorder. Hold a trace to inspect it while the model keeps running. Saved predictions compare final powered speeds at the same load. A separate fixed-voltage resistor experiment is available. |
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

## Learner accounts

Open **[Sign in](http://localhost:8174/#sign-in)** or **[Create an account](http://localhost:8174/#sign-up)**. The account pages are static and responsive. Sign-up first verifies ownership of the email address; the link lets the learner choose a display name and a password of 15–128 characters. The learner can keep the current browser’s guest notebook when creating the account. Signing in to an existing account opens that account’s notebook on any device using this server; existing guest work on the device stays separate.

- **Local demo:** No email service is configured, so the confirmation screen offers a button that opens the saved link directly. Messages are also written to `.eml` files in `data/mail/` on the server machine. This private outbox is outside the served web directory and is ignored by Git.
- **Email delivery:** Copy `.env.example` to `.env` (the server reads it automatically) and set `APP_BASE_URL` to the public HTTPS origin, `AUTH_MAIL_MODE=smtp`, `SMTP_HOST`, `SMTP_FROM`, and the provider’s connection settings. Use `SMTP_SECURITY=starttls` (normally port 587) or `ssl` (normally 465); configure `SMTP_USERNAME` and `SMTP_PASSWORD` when the relay requires them. For Gmail, enable 2-step verification, create an app password, and use `smtp.gmail.com`, port 587, `starttls`, your full Gmail address as both `SMTP_FROM` and `SMTP_USERNAME`, and the app password as `SMTP_PASSWORD`. Use the frontend’s origin for `APP_BASE_URL` when developing with Vite. Verification links expire after 24 hours; password-reset links expire after 30 minutes. Request another email if a link has expired.
- **Sessions:** Sign-in uses an opaque, server-revocable HTTP-only cookie, with a 12-hour server expiry or 30 days when **Remember me** is selected. HTTPS cookies are Secure. Passwords are hashed with Argon2id; only digests of session and one-time email tokens are stored in the database. Sign-up, recovery and login are rate limited. Use **My account** to change a password, sign out on this device, or sign out everywhere. Password changes revoke other sessions; a reset revokes all sessions and requires sign-in again.

## Storage and optional Gemini integration

- **Progress:** By default the server creates `data/blackbox.sqlite3`. Guests have private per-browser profiles; verified accounts have persistent cross-device notebooks. Existing databases gain the account tables on startup. Retrying a submission with the same request ID does not add a duplicate trial.
- **PostgreSQL:** To use an existing empty database, run `uv sync --frozen --extra postgres`, set `DATABASE_URL=postgresql+psycopg://user:password@localhost:5432/blackbox` and run the server with the same extra (`uv run --extra postgres uvicorn api.main:app --port 8174`). The app creates its tables on startup. Switching databases selects a separate notebook store.
- **Gemini:** Set `GEMINI_API_KEY` on the **server**. `GEMINI_MODEL` defaults to `gemini-flash-latest` and can be changed to a Gemini model supporting text and images. The server reads `.env` from the repository root automatically; copy `.env.example` to `.env` to use local settings. Never prefix the key with `VITE_`.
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
- **Motor stand:** `I = (V − Kω)/R`, `J·dω/dt = K·I − τload`, with `R = 2 Ω`, `K = 0.02` in SI units and `J = 0.0002 kg·m²` including the flywheel. The non-reversing shaft accepts 1–120 mN·m of constant opposing torque; the original lesson corresponds to 10 mN·m. Powered steps use the analytic first-order response. Opening the supply sets current to zero and the load slows the shaft to rest. The ideal connected supply can absorb current during deceleration. The animation is slowed 60×; the meters use model time. Winding inductance, thermal limits and switching transients are omitted. The voltage reference is the last successful Lab trial or 6 V.
- **Voltmeter:** An ideal high-impedance meter resolves `V(red) − V(black)` from the current circuit topology and known voltage drops. At 5 V with a 330 Ω resistor and a forward LED, the resistor reads 3.00 V and the LED reads 2.00 V. Swapping probes negates the reading. The meter distinguishes an undefined floating measurement from a measured zero.
- **Resistor prediction:** At 12 V, a change from 20 Ω to 40 Ω reduces current from 600 mA to 300 mA. The graph is computed from Ohm’s law.
- **Investigation:** The motor case uses predefined readings and a deterministic evidence rubric. The assembly is a three-part, three-station exercise. Bulb and solar measurements appear in the notebook without awarding motor lesson completion.
- **Filament bulb:** An ideal 6 V / 3 W teaching lamp is calibrated to 2,700 K at its rated point. Resistance is interpolated from selected tungsten `R(T)/R(300 K)` values. A lumped heat balance integrates electrical heating `V²/R(T)`, net thermal radiation proportional to `T⁴ − Troom⁴` and conduction proportional to `T − Troom`. The illustrative heat capacity is 0.0006 J/K; rated losses are split 90% radiation and 10% conduction. The supply has zero internal resistance, so its simulated cold-start surge is not a measured peak for a particular commercial bulb. Glow uses relative spectral radiance as a visual cue, not calibrated lumens. Each switching experiment starts from its stated initial condition.
- **Solar panel:** Maximum available DC power follows the PVWatts v5 equation, with an illustrative 100 W rating at 1,000 W/m² and 25 °C and a −0.4%/°C power coefficient. Effective irradiance is the direct-normal beam multiplied by the incidence cosine and uniform-filter transmission. Sun and panel share an azimuth. Cell temperature is an independent input; diffuse/reflected irradiance, detailed reflection losses, partial-cell shading, bypass diodes and inverters are outside this experiment.
- **Pendulum:** A point mass on a massless string obeys `θ″ = −(g/L) sin θ`. The nonlinear period is evaluated using the arithmetic–geometric mean; the angular trajectory is integrated over one period using RK4. At zero displacement the bob stays at rest. No air drag or pivot friction is included.
- **Gears:** An ideal no-slip external gear pair trades angular speed for torque at constant power. The signed speed ratio is `−Nin/Nout` for two wheels and `+Nin/Nout` with an idler. All wheels use a common module. Shaft inertia, friction and backlash are omitted.
- **Hydraulics:** `Pavailable = Fin/Ain`, `Fcapacity = Pavailable × Aout` and `rise = delivered volume/Aout`. A 50 mm pump stroke delivers oil only when available force exceeds the load weight, and only up to the 80 mm ram stop. The ideal check valve holds position between strokes. Changing either bore resets the oil volume. The model neglects cylinder friction, leakage and fluid head.

### References for the instruments

- [OpenStax: Pendulums](https://openstax.org/books/university-physics-volume-1/pages/15-4-pendulums), [KHK: Gear Trains](https://khkgears.net/new/gear_knowledge/gear_technical_reference/gear-trains.html), and [OpenStax: Pascal’s Principle and Hydraulics](https://openstax.org/books/university-physics-volume-1/pages/14-3-pascals-principle-and-hydraulics) — equations and physical assumptions for the mechanics benches.

- [PhET: Circuit Construction Kit DC, Virtual Lab](https://phet.colorado.edu/sims/html/circuit-construction-kit-dc-virtual-lab/latest/circuit-construction-kit-dc-virtual-lab_en.html) — placing measurement tools in the same workspace as the circuit.
- [Fluke: Measuring DC voltage](https://www.fluke.com/en-us/learn/blog/digital-multimeters/how-to-measure-dc-voltage-with-a-digital-multimeter) — COM/V probe placement and reversed-polarity readings.
- [University of Michigan CTMS: Motor Speed, System Modeling](https://ctms.engin.umich.edu/CTMS/index.php?example=MotorSpeed&section=SystemModeling) — torque/current and back-EMF/speed relationships. The constants and simplifications above are specific to this teaching model.
- [Texas Christian University: Stefan–Boltzmann Law, table 1](https://personal.tcu.edu/ystrzhemechn/classes/2010/summer/Labs/lab22.htm) — tungsten resistance as a function of temperature; [American Journal of Physics lamp experiment](https://pubs.aip.org/ajp/article/81/7/512/1057555) — radiative and approximately linear thermal losses.
- [pvlib: PVWatts DC model](https://pvlib-python.readthedocs.io/en/stable/reference/generated/pvlib.pvsystem.pvwatts_dc.html) and [Sandia PVPMC: plane-of-array beam](https://pvpmc.sandia.gov/modeling-guide/1-weather-design-inputs/plane-of-array-poa-irradiance/calculating-poa-irradiance/poa-beam/) — irradiance, cell temperature and beam projection.

## Verify and navigate the code

```sh
uv run --frozen pytest -q
npm --prefix web run build
```

`api/lesson.py` holds the motor activities, evidence and grading. `api/energy.py` calculates lamp recordings and solar output. `api/storage.py` stores learners and trials. `api/guide.py` handles optional Gemini assistance, while `api/main.py` exposes the endpoints. The Three.js / React Three Fiber scenes live in `web/src/simulation/`; their state also drives the keyboard controls and notebook submissions.
